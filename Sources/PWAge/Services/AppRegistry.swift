import Foundation

final class AppRegistry {
    static let shared = AppRegistry()

    private let encoder: JSONEncoder
    private let decoder: JSONDecoder

    private init() {
        encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        encoder.dateEncodingStrategy = .iso8601

        decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
    }

    func loadAll() throws -> [PWAApp] {
        guard FileManager.default.fileExists(atPath: AppPaths.registryFile.path) else {
            return []
        }
        let data = try Data(contentsOf: AppPaths.registryFile)
        return try decoder.decode([PWAApp].self, from: data)
    }

    func find(id: UUID) -> PWAApp? {
        (try? loadAll())?.first { $0.id == id }
    }

    func saveAll(_ apps: [PWAApp]) throws {
        try FileManager.default.createDirectory(
            at: AppPaths.supportDirectory,
            withIntermediateDirectories: true
        )
        let data = try encoder.encode(apps)
        try data.write(to: AppPaths.registryFile, options: .atomic)
    }

    func upsert(_ app: PWAApp) throws {
        var apps = try loadAll()
        if let index = apps.firstIndex(where: { $0.id == app.id }) {
            apps[index] = app
        } else {
            apps.append(app)
        }
        try saveAll(apps)
    }

    func remove(id: UUID) throws {
        var apps = try loadAll()
        apps.removeAll { $0.id == id }
        try saveAll(apps)
    }

    func encodeApp(_ app: PWAApp) throws -> Data {
        try encoder.encode(app)
    }

    func decodeApp(from url: URL) -> PWAApp? {
        guard let data = try? Data(contentsOf: url) else { return nil }
        return try? decoder.decode(PWAApp.self, from: data)
    }
}
