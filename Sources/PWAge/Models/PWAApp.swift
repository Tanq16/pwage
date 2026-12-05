import Foundation

enum OutOfScopeBehavior: String, Codable, CaseIterable {
    case bar
    case browser

    var displayName: String {
        switch self {
        case .bar:
            return "Show bar in app"
        case .browser:
            return "Open in default browser"
        }
    }
}

struct PWAApp: Codable, Identifiable, Equatable {
    let id: UUID
    var name: String
    var startURL: URL
    var scopeURL: URL
    var allowedHosts: [String]
    var outOfScopeBehavior: OutOfScopeBehavior
    var bundleName: String
    var createdAt: Date

    var bundleURL: URL {
        AppPaths.appsDirectory.appendingPathComponent("\(bundleName).app", isDirectory: true)
    }

    var bundleIdentifier: String {
        "com.pwage.app.\(id.uuidString.lowercased())"
    }

    var webDataURL: URL {
        FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/WebKit/\(bundleIdentifier)", isDirectory: true)
    }

    func isInScope(_ url: URL) -> Bool {
        guard let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" else {
            return false
        }
        guard let host = url.host?.lowercased() else {
            return false
        }

        if let scopeHost = scopeURL.host?.lowercased(),
           scheme == scopeURL.scheme?.lowercased(),
           host == scopeHost,
           normalizedPort(url) == normalizedPort(scopeURL) {
            let scopePath = normalizedScopePath(scopeURL.path)
            let targetPath = normalizedScopePath(url.path)
            if scopePath == "/" || targetPath.hasPrefix(scopePath) {
                return true
            }
        }

        for allowed in allowedHosts {
            let entry = allowed.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            if entry.isEmpty { continue }
            if entry.hasPrefix(".") {
                let suffix = String(entry.dropFirst())
                if host == suffix || host.hasSuffix(entry) {
                    return true
                }
            } else if host == entry {
                return true
            }
        }

        return false
    }

    private func normalizedPort(_ url: URL) -> Int {
        if let port = url.port { return port }
        return url.scheme?.lowercased() == "https" ? 443 : 80
    }

    private func normalizedScopePath(_ path: String) -> String {
        if path.isEmpty || path == "/" { return "/" }
        return path.hasSuffix("/") ? path : path + "/"
    }
}

enum AppPaths {
    static var supportDirectory: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        return base.appendingPathComponent("PWAge", isDirectory: true)
    }

    static var registryFile: URL {
        supportDirectory.appendingPathComponent("apps.json", isDirectory: false)
    }

    static var appsDirectory: URL {
        let home = FileManager.default.homeDirectoryForCurrentUser
        return home.appendingPathComponent("Applications/PWAgeApps", isDirectory: true)
    }
}
