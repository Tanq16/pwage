// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "PWAge",
    platforms: [
        .macOS(.v14)
    ],
    products: [
        .executable(name: "PWAge", targets: ["PWAge"])
    ],
    targets: [
        .executableTarget(
            name: "PWAge",
            path: "Sources/PWAge",
            linkerSettings: [
                .linkedFramework("AppKit"),
                .linkedFramework("WebKit"),
                .linkedFramework("UniformTypeIdentifiers")
            ]
        )
    ]
)
