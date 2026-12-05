import AppKit

final class OutsideAppBarView: NSVisualEffectView {
    var onBack: (() -> Void)?
    var onOpenInBrowser: (() -> Void)?
    var onClose: (() -> Void)?

    private let urlLabel = NSTextField(labelWithString: "")
    private let backButton = NSButton()
    private let browserButton = NSButton()
    private let closeButton = NSButton()
    private let separator = NSBox()

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        material = .headerView
        blendingMode = .withinWindow
        state = .followsWindowActiveState
        setupUI()
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    func update(url: URL?, canGoBack: Bool) {
        urlLabel.stringValue = url?.absoluteString ?? ""
        backButton.isEnabled = canGoBack
    }

    private func setupUI() {
        backButton.bezelStyle = .accessoryBarAction
        backButton.isBordered = false
        backButton.image = NSImage(systemSymbolName: "chevron.left", accessibilityDescription: "Back")
        backButton.target = self
        backButton.action = #selector(backTapped)
        backButton.toolTip = "Back"

        urlLabel.font = .monospacedSystemFont(ofSize: 11, weight: .regular)
        urlLabel.textColor = .secondaryLabelColor
        urlLabel.lineBreakMode = .byTruncatingMiddle
        urlLabel.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)

        browserButton.title = "Open in Browser"
        browserButton.bezelStyle = .rounded
        browserButton.controlSize = .small
        browserButton.font = .systemFont(ofSize: 11)
        browserButton.target = self
        browserButton.action = #selector(openInBrowserTapped)

        closeButton.bezelStyle = .accessoryBarAction
        closeButton.isBordered = false
        closeButton.image = NSImage(systemSymbolName: "xmark", accessibilityDescription: "Return to App")
        closeButton.target = self
        closeButton.action = #selector(closeTapped)
        closeButton.toolTip = "Return to app"

        let stack = NSStackView(views: [backButton, urlLabel, NSView(), browserButton, closeButton])
        stack.translatesAutoresizingMaskIntoConstraints = false
        stack.orientation = .horizontal
        stack.alignment = .centerY
        stack.spacing = 8

        separator.translatesAutoresizingMaskIntoConstraints = false
        separator.boxType = .separator

        addSubview(stack)
        addSubview(separator)

        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 10),
            stack.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -10),
            stack.centerYAnchor.constraint(equalTo: centerYAnchor),

            separator.leadingAnchor.constraint(equalTo: leadingAnchor),
            separator.trailingAnchor.constraint(equalTo: trailingAnchor),
            separator.bottomAnchor.constraint(equalTo: bottomAnchor),
            separator.heightAnchor.constraint(equalToConstant: 1)
        ])
    }

    @objc private func backTapped() {
        onBack?()
    }

    @objc private func openInBrowserTapped() {
        onOpenInBrowser?()
    }

    @objc private func closeTapped() {
        onClose?()
    }
}
