import AppKit
import Foundation

enum IconBuilderError: LocalizedError {
    case iconutilFailed(Int32)

    var errorDescription: String? {
        switch self {
        case .iconutilFailed(let status):
            return "iconutil failed with exit status \(status)."
        }
    }
}

enum IconBuilder {
    private static let iconSpecs: [(name: String, pixels: Int)] = [
        ("icon_16x16.png", 16),
        ("icon_16x16@2x.png", 32),
        ("icon_32x32.png", 32),
        ("icon_32x32@2x.png", 64),
        ("icon_128x128.png", 128),
        ("icon_128x128@2x.png", 256),
        ("icon_256x256.png", 256),
        ("icon_256x256@2x.png", 512),
        ("icon_512x512.png", 512),
        ("icon_512x512@2x.png", 1024)
    ]

    static func writeICNS(from image: NSImage?, fallbackName: String, to destination: URL) throws {
        let sourceImage = image ?? renderMonogramIcon(for: fallbackName)
        let tempDir = FileManager.default.temporaryDirectory
            .appendingPathComponent("pwage-icon-\(UUID().uuidString).iconset", isDirectory: true)
        try FileManager.default.createDirectory(at: tempDir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: tempDir) }

        for spec in iconSpecs {
            let pngData = renderPNG(image: sourceImage, pixels: spec.pixels)
            try pngData.write(to: tempDir.appendingPathComponent(spec.name))
        }

        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
        process.arguments = ["-c", "icns", tempDir.path, "-o", destination.path]
        process.standardOutput = FileHandle.nullDevice
        process.standardError = FileHandle.nullDevice
        try process.run()
        process.waitUntilExit()
        guard process.terminationStatus == 0 else {
            throw IconBuilderError.iconutilFailed(process.terminationStatus)
        }
    }

    static func renderMonogramIcon(for name: String) -> NSImage {
        let size = NSSize(width: 512, height: 512)
        let image = NSImage(size: size)
        image.lockFocus()

        let rect = NSRect(origin: .zero, size: size)
        let insetRect = rect.insetBy(dx: 36, dy: 36)
        let path = NSBezierPath(roundedRect: insetRect, xRadius: 96, yRadius: 96)

        let hue = CGFloat(abs(name.hashValue) % 360) / 360.0
        let bgColor = NSColor(calibratedHue: hue, saturation: 0.45, brightness: 0.28, alpha: 1.0)
        bgColor.setFill()
        path.fill()

        let letter = String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(1)).uppercased()
        let attrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.systemFont(ofSize: 220, weight: .semibold),
            .foregroundColor: NSColor.white
        ]
        let text = NSAttributedString(string: letter.isEmpty ? "W" : letter, attributes: attrs)
        let textSize = text.size()
        let textPoint = NSPoint(
            x: (size.width - textSize.width) / 2,
            y: (size.height - textSize.height) / 2
        )
        text.draw(at: textPoint)

        image.unlockFocus()
        return image
    }

    private static func renderPNG(image: NSImage, pixels: Int) -> Data {
        guard let rep = NSBitmapImageRep(
            bitmapDataPlanes: nil,
            pixelsWide: pixels,
            pixelsHigh: pixels,
            bitsPerSample: 8,
            samplesPerPixel: 4,
            hasAlpha: true,
            isPlanar: false,
            colorSpaceName: .deviceRGB,
            bytesPerRow: 0,
            bitsPerPixel: 0
        ) else {
            return Data()
        }
        rep.size = NSSize(width: pixels, height: pixels)

        NSGraphicsContext.saveGraphicsState()
        if let context = NSGraphicsContext(bitmapImageRep: rep) {
            NSGraphicsContext.current = context
            context.imageInterpolation = .high
            let targetRect = NSRect(x: 0, y: 0, width: pixels, height: pixels)
            image.draw(in: targetRect, from: .zero, operation: .copy, fraction: 1.0)
        }
        NSGraphicsContext.restoreGraphicsState()

        return rep.representation(using: .png, properties: [:]) ?? Data()
    }
}
