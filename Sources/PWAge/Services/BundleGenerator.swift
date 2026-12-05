import AppKit
import Foundation

enum BundleGeneratorError: LocalizedError {
    case missingExecutable
    case codesignFailed(Int32)

    var errorDescription: String? {
        switch self {
        case .missingExecutable:
            return "Unable to locate the PWAge executable to build the app bundle."
        case .codesignFailed(let status):
            return "codesign failed with exit status \(status)."
        }
    }
}

enum BundleGenerator {
    static func sanitizeBundleName(_ name: String) -> String {
        let invalid = CharacterSet(charactersIn: "/:\\?%*|\"<>")
        let cleaned = name
            .components(separatedBy: invalid)
            .joined(separator: " ")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return cleaned.isEmpty ? "WebApp" : cleaned
    }

    static func uniqueBundleName(for name: String, excluding id: UUID? = nil) -> String {
        let base = sanitizeBundleName(name)
        let existing = Set(
            ((try? AppRegistry.shared.loadAll()) ?? [])
                .filter { $0.id != id }
                .map { $0.bundleName.lowercased() }
        )
        if !existing.contains(base.lowercased()) {
            return base
        }
        var counter = 2
        while existing.contains("\(base) \(counter)".lowercased()) {
            counter += 1
        }
        return "\(base) \(counter)"
    }

    static func createOrUpdateBundle(for app: PWAApp, iconImage: NSImage?, previousBundleURL: URL? = nil) throws {
        guard let sourceExecutable = Bundle.main.executableURL else {
            throw BundleGeneratorError.missingExecutable
        }

        let fm = FileManager.default
        try fm.createDirectory(at: AppPaths.appsDirectory, withIntermediateDirectories: true)

        let bundleURL = app.bundleURL
        let iconSourceBundle = previousBundleURL ?? bundleURL
        let existingIconURL = iconSourceBundle
            .appendingPathComponent("Contents/Resources/AppIcon.icns", isDirectory: false)
        let preservedIcon = (iconImage == nil && fm.fileExists(atPath: existingIconURL.path))
            ? try? Data(contentsOf: existingIconURL)
            : nil

        let contentsURL = bundleURL.appendingPathComponent("Contents", isDirectory: true)
        let macOSURL = contentsURL.appendingPathComponent("MacOS", isDirectory: true)
        let resourcesURL = contentsURL.appendingPathComponent("Resources", isDirectory: true)

        try fm.createDirectory(at: macOSURL, withIntermediateDirectories: true)
        try fm.createDirectory(at: resourcesURL, withIntermediateDirectories: true)

        let destExecutable = macOSURL.appendingPathComponent("PWAge")
        if fm.fileExists(atPath: destExecutable.path) {
            try fm.removeItem(at: destExecutable)
        }
        try fm.copyItem(at: sourceExecutable, to: destExecutable)
        try fm.setAttributes([.posixPermissions: 0o755], ofItemAtPath: destExecutable.path)

        let plistURL = contentsURL.appendingPathComponent("Info.plist")
        let plistDict: [String: Any] = [
            "CFBundleDevelopmentRegion": "en",
            "CFBundleDisplayName": app.name,
            "CFBundleExecutable": "PWAge",
            "CFBundleIconFile": "AppIcon",
            "CFBundleIdentifier": "com.pwage.app.\(app.id.uuidString.lowercased())",
            "CFBundleInfoDictionaryVersion": "6.0",
            "CFBundleName": app.name,
            "CFBundlePackageType": "APPL",
            "CFBundleShortVersionString": "1.0",
            "CFBundleVersion": "1",
            "LSMinimumSystemVersion": "14.0",
            "NSAppTransportSecurity": [
                "NSAllowsArbitraryLoads": true
            ],
            "NSHighResolutionCapable": true,
            "PWAgeAppID": app.id.uuidString
        ]
        let plistData = try PropertyListSerialization.data(
            fromPropertyList: plistDict,
            format: .xml,
            options: 0
        )
        try plistData.write(to: plistURL, options: .atomic)

        let appConfigURL = resourcesURL.appendingPathComponent("app.json")
        let appConfigData = try AppRegistry.shared.encodeApp(app)
        try appConfigData.write(to: appConfigURL, options: .atomic)

        let destIconURL = resourcesURL.appendingPathComponent("AppIcon.icns")
        if let iconImage {
            try IconBuilder.writeICNS(from: iconImage, fallbackName: app.name, to: destIconURL)
        } else if let preservedIcon {
            try preservedIcon.write(to: destIconURL, options: .atomic)
        } else {
            try IconBuilder.writeICNS(from: nil, fallbackName: app.name, to: destIconURL)
        }

        try codesignAdHoc(bundleURL: bundleURL)
        try? fm.setAttributes([.modificationDate: Date()], ofItemAtPath: bundleURL.path)

        if let previous = previousBundleURL, previous != bundleURL, fm.fileExists(atPath: previous.path) {
            try fm.removeItem(at: previous)
        }
    }

    static func removeBundle(for app: PWAApp) throws {
        let fm = FileManager.default
        if fm.fileExists(atPath: app.bundleURL.path) {
            try fm.removeItem(at: app.bundleURL)
        }
    }

    private static func codesignAdHoc(bundleURL: URL) throws {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/codesign")
        process.arguments = ["--force", "--sign", "-", bundleURL.path]
        process.standardOutput = FileHandle.nullDevice
        process.standardError = FileHandle.nullDevice
        try process.run()
        process.waitUntilExit()
        guard process.terminationStatus == 0 else {
            throw BundleGeneratorError.codesignFailed(process.terminationStatus)
        }
    }
}
