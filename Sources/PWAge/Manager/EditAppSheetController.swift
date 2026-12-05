import AppKit

final class EditAppSheetController: NSWindowController {
    private let app: PWAApp
    private let onSave: (PWAApp) -> Void

    private let nameField = NSTextField()
    private let startURLField = NSTextField()
    private let scopeURLField = NSTextField()
    private let allowedHostsField = NSTextField()
    private let outOfScopePopup = NSPopUpButton()
    private let errorLabel = NSTextField(labelWithString: "")

    init(app: PWAApp, onSave: @escaping (PWAApp) -> Void) {
        self.app = app
        self.onSave = onSave

        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 460, height: 300),
            styleMask: [.titled, .closable],
            backing: .buffered,
            defer: false
        )
        window.title = "Edit \(app.name)"
        super.init(window: window)
        setupUI()
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    private func setupUI() {
        guard let contentView = window?.contentView else { return }

        nameField.stringValue = app.name
        startURLField.stringValue = app.startURL.absoluteString
        scopeURLField.stringValue = app.scopeURL.absoluteString
        allowedHostsField.stringValue = app.allowedHosts.joined(separator: ", ")
        allowedHostsField.placeholderString = "auth.example.com, .cdn.example.com"

        for behavior in OutOfScopeBehavior.allCases {
            outOfScopePopup.addItem(withTitle: behavior.displayName)
        }
        if let idx = OutOfScopeBehavior.allCases.firstIndex(of: app.outOfScopeBehavior) {
            outOfScopePopup.selectItem(at: idx)
        }

        errorLabel.textColor = .systemRed
        errorLabel.font = .systemFont(ofSize: 12)
        errorLabel.isHidden = true

        let grid = NSGridView(views: [
            [makeLabel("Name"), nameField],
            [makeLabel("Start URL"), startURLField],
            [makeLabel("Scope URL"), scopeURLField],
            [makeLabel("Allowed Hosts"), allowedHostsField],
            [makeLabel("Out-of-scope Links"), outOfScopePopup]
        ])
        grid.translatesAutoresizingMaskIntoConstraints = false
        grid.rowSpacing = 12
        grid.columnSpacing = 12
        grid.column(at: 0).xPlacement = .trailing
        grid.column(at: 1).xPlacement = .fill

        let cancelButton = NSButton(title: "Cancel", target: self, action: #selector(cancelTapped))
        cancelButton.keyEquivalent = "\u{1b}"
        let saveButton = NSButton(title: "Save", target: self, action: #selector(saveTapped))
        saveButton.keyEquivalent = "\r"
        saveButton.bezelStyle = .rounded

        let buttonRow = NSStackView(views: [errorLabel, NSView(), cancelButton, saveButton])
        buttonRow.translatesAutoresizingMaskIntoConstraints = false
        buttonRow.orientation = .horizontal
        buttonRow.spacing = 8

        contentView.addSubview(grid)
        contentView.addSubview(buttonRow)

        NSLayoutConstraint.activate([
            grid.topAnchor.constraint(equalTo: contentView.topAnchor, constant: 20),
            grid.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 20),
            grid.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -20),

            buttonRow.topAnchor.constraint(greaterThanOrEqualTo: grid.bottomAnchor, constant: 18),
            buttonRow.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 20),
            buttonRow.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -20),
            buttonRow.bottomAnchor.constraint(equalTo: contentView.bottomAnchor, constant: -16)
        ])
    }

    private func makeLabel(_ text: String) -> NSTextField {
        let label = NSTextField(labelWithString: text)
        label.font = .systemFont(ofSize: 13)
        return label
    }

    @objc private func cancelTapped() {
        guard let window, let parent = window.sheetParent else {
            close()
            return
        }
        parent.endSheet(window, returnCode: .cancel)
    }

    @objc private func saveTapped() {
        let name = nameField.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else {
            showError("Name cannot be empty.")
            return
        }
        guard let startURL = ManifestFetcher.normalizeInputURL(startURLField.stringValue) else {
            showError("Start URL must be a valid http/https URL.")
            return
        }
        guard let scopeURL = ManifestFetcher.normalizeInputURL(scopeURLField.stringValue) else {
            showError("Scope URL must be a valid http/https URL.")
            return
        }

        let allowedHosts = allowedHostsField.stringValue
            .split(separator: ",")
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }

        let behaviorIndex = max(0, outOfScopePopup.indexOfSelectedItem)
        let behavior = OutOfScopeBehavior.allCases[behaviorIndex]

        var updated = app
        updated.name = name
        updated.startURL = startURL
        updated.scopeURL = scopeURL
        updated.allowedHosts = allowedHosts
        updated.outOfScopeBehavior = behavior
        if updated.name != app.name {
            updated.bundleName = BundleGenerator.uniqueBundleName(for: name, excluding: app.id)
        }

        onSave(updated)
        if let window, let parent = window.sheetParent {
            parent.endSheet(window, returnCode: .OK)
        } else {
            close()
        }
    }

    private func showError(_ message: String) {
        errorLabel.stringValue = message
        errorLabel.isHidden = false
    }
}
