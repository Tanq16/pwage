import AppKit
import Foundation

struct FetchedAppMetadata {
    let name: String
    let startURL: URL
    let scopeURL: URL
    let iconImage: NSImage?
}

enum ManifestFetchError: LocalizedError {
    case invalidURL
    case unreachable(URL, Error)

    var errorDescription: String? {
        switch self {
        case .invalidURL:
            return "Enter a valid http or https URL."
        case .unreachable(let url, let error):
            return "Could not load \(url.absoluteString): \(error.localizedDescription)"
        }
    }
}

private struct WebManifest: Decodable {
    struct Icon: Decodable {
        let src: String
        let sizes: String?
        let type: String?
    }

    let name: String?
    let shortName: String?
    let startURL: String?
    let scope: String?
    let icons: [Icon]?

    enum CodingKeys: String, CodingKey {
        case name
        case shortName = "short_name"
        case startURL = "start_url"
        case scope
        case icons
    }
}

enum ManifestFetcher {
    private static let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 10
        config.timeoutIntervalForResource = 15
        return URLSession(configuration: config)
    }()

    static func normalizeInputURL(_ raw: String) -> URL? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        let withScheme: String
        if trimmed.contains("://") {
            withScheme = trimmed
        } else if prefersHTTP(trimmed) {
            withScheme = "http://" + trimmed
        } else {
            withScheme = "https://" + trimmed
        }
        guard let url = URL(string: withScheme),
              let scheme = url.scheme?.lowercased(),
              scheme == "http" || scheme == "https",
              url.host != nil else {
            return nil
        }
        return url
    }

    private static func prefersHTTP(_ raw: String) -> Bool {
        let authority = raw.split(separator: "/", maxSplits: 1).first.map(String.init) ?? raw
        if authority.hasPrefix("[") {
            return true
        }
        let host = (authority.split(separator: ":", maxSplits: 1).first.map(String.init) ?? authority).lowercased()
        if host == "localhost" || host.hasSuffix(".local") || host.hasSuffix(".localhost") {
            return true
        }
        let octets = host.split(separator: ".", omittingEmptySubsequences: false)
        if octets.count == 4 && octets.allSatisfy({ part in
            guard let num = Int(part) else { return false }
            return num >= 0 && num <= 255
        }) {
            return true
        }
        return false
    }

    static func fetch(from rawURL: String) async throws -> FetchedAppMetadata {
        guard let inputURL = normalizeInputURL(rawURL) else {
            throw ManifestFetchError.invalidURL
        }

        let fallbackName = defaultName(for: inputURL)
        let originURL = origin(of: inputURL)

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(from: inputURL)
        } catch {
            throw ManifestFetchError.unreachable(inputURL, error)
        }
        let resolvedURL = response.url ?? inputURL
        let html = String(data: data, encoding: .utf8)
            ?? String(data: data, encoding: .isoLatin1)
            ?? ""

        var name = extractTitle(from: html) ?? fallbackName
        var startURL = resolvedURL
        var scopeURL = origin(of: resolvedURL)
        var iconCandidates: [URL] = []

        if let manifestHref = extractLinkHref(from: html, relContaining: "manifest"),
           let manifestURL = URL(string: manifestHref, relativeTo: resolvedURL)?.absoluteURL,
           let (manifestData, _) = try? await session.data(from: manifestURL),
           let manifest = try? JSONDecoder().decode(WebManifest.self, from: manifestData) {
            if let manifestName = manifest.shortName ?? manifest.name,
               !manifestName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                name = manifestName.trimmingCharacters(in: .whitespacesAndNewlines)
            }
            if let start = manifest.startURL,
               let resolvedStart = URL(string: start, relativeTo: manifestURL)?.absoluteURL {
                startURL = resolvedStart
            }
            if let scope = manifest.scope,
               let resolvedScope = URL(string: scope, relativeTo: manifestURL)?.absoluteURL {
                scopeURL = resolvedScope
            } else {
                scopeURL = origin(of: startURL)
            }
            if let icons = manifest.icons {
                let sorted = icons.sorted { iconScore($0) > iconScore($1) }
                for icon in sorted {
                    if let url = URL(string: icon.src, relativeTo: manifestURL)?.absoluteURL {
                        iconCandidates.append(url)
                    }
                }
            }
        }

        for rel in ["apple-touch-icon", "icon"] {
            if let href = extractLinkHref(from: html, relContaining: rel),
               let url = URL(string: href, relativeTo: resolvedURL)?.absoluteURL {
                iconCandidates.append(url)
            }
        }
        iconCandidates.append(originURL.appendingPathComponent("favicon.ico"))

        let iconImage = await fetchFirstValidImage(from: iconCandidates)
        return FetchedAppMetadata(
            name: name,
            startURL: startURL,
            scopeURL: scopeURL,
            iconImage: iconImage
        )
    }

    private static func fetchFirstValidImage(from urls: [URL]) async -> NSImage? {
        var seen = Set<URL>()
        for url in urls where seen.insert(url).inserted {
            guard let (data, response) = try? await session.data(from: url) else { continue }
            if let http = response as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
                continue
            }
            if let image = NSImage(data: data), image.size.width > 0, image.size.height > 0 {
                return image
            }
        }
        return nil
    }

    private static func iconScore(_ icon: WebManifest.Icon) -> Int {
        var score = 0
        if icon.type?.lowercased().contains("png") == true || icon.src.lowercased().hasSuffix(".png") {
            score += 1000
        }
        if let sizes = icon.sizes {
            let maxDim = sizes
                .split(separator: " ")
                .compactMap { part -> Int? in
                    let dims = part.lowercased().split(separator: "x")
                    return dims.first.flatMap { Int($0) }
                }
                .max() ?? 0
            score += min(maxDim, 1024)
        }
        return score
    }

    private static func origin(of url: URL) -> URL {
        var components = URLComponents()
        components.scheme = url.scheme
        components.host = url.host
        components.port = url.port
        components.path = "/"
        return components.url ?? url
    }

    private static func defaultName(for url: URL) -> String {
        guard let host = url.host else { return "Web App" }
        let stripped = host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
        let base = stripped.split(separator: ".").first.map(String.init) ?? stripped
        return base.prefix(1).uppercased() + base.dropFirst()
    }

    private static func extractTitle(from html: String) -> String? {
        guard let regex = try? NSRegularExpression(
            pattern: "<title[^>]*>(.*?)</title>",
            options: [.caseInsensitive, .dotMatchesLineSeparators]
        ) else { return nil }
        let range = NSRange(html.startIndex..., in: html)
        guard let match = regex.firstMatch(in: html, range: range),
              let textRange = Range(match.range(at: 1), in: html) else {
            return nil
        }
        let cleaned = decodeBasicEntities(String(html[textRange]))
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return cleaned.isEmpty ? nil : cleaned
    }

    private static func extractLinkHref(from html: String, relContaining needle: String) -> String? {
        guard let tagRegex = try? NSRegularExpression(
            pattern: "<link\\b[^>]*>",
            options: [.caseInsensitive]
        ) else { return nil }
        let range = NSRange(html.startIndex..., in: html)
        let matches = tagRegex.matches(in: html, range: range)
        for match in matches {
            guard let tagRange = Range(match.range, in: html) else { continue }
            let tag = String(html[tagRange])
            guard let rel = extractAttribute("rel", from: tag)?.lowercased(),
                  rel.contains(needle) else { continue }
            if let href = extractAttribute("href", from: tag), !href.isEmpty {
                return decodeBasicEntities(href)
            }
        }
        return nil
    }

    private static func extractAttribute(_ name: String, from tag: String) -> String? {
        let pattern = "\\b\(name)\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))"
        guard let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive]) else {
            return nil
        }
        let range = NSRange(tag.startIndex..., in: tag)
        guard let match = regex.firstMatch(in: tag, range: range) else { return nil }
        for idx in 1...3 {
            if let r = Range(match.range(at: idx), in: tag) {
                return String(tag[r])
            }
        }
        return nil
    }

    private static func decodeBasicEntities(_ string: String) -> String {
        string
            .replacingOccurrences(of: "&amp;", with: "&")
            .replacingOccurrences(of: "&lt;", with: "<")
            .replacingOccurrences(of: "&gt;", with: ">")
            .replacingOccurrences(of: "&quot;", with: "\"")
            .replacingOccurrences(of: "&#39;", with: "'")
    }
}
