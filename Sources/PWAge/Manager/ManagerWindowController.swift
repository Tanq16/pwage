import AppKit

final class ManagerWindowController: NSWindowController, NSTableViewDataSource, NSTableViewDelegate {
    private var apps: [PWAApp] = []
    private var editSheetController: EditAppSheetController?

    private let urlField = NSTextField()
    private let installButton = NSButton(title: "Install", target: nil, action: nil)
    private let spinner = NSProgressIndicator()
    private let tableView = NSTableView()
    private let statusLabel = NSTextField(labelWithString: "")
    private let openButton = NSButton(title: "Open", target: nil, action: nil)
    private let editButton = NSButton(title: "Edit", target: nil, action: nil)
    private let reinstallButton = NSButton(title: "Reinstall", target: nil, action: nil)
    private let uninstallButton = NSButton(title: "Uninstall", target: nil, action: nil)

    init() {
        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 640, height: 460),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "PWAge"
        window.minSize = NSSize(width: 520, height: 340)
        window.center()
        window.setFrameAutosaveName("PWAgeManagerWindow")
        super.init(window: window)
        setupUI()
        reloadApps()
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    private func setupUI() {
        guard let contentView = window?.contentView else { return }

        urlField.placeholderString = "https://example.com"
        urlField.bezelStyle = .roundedBezel

        installButton.target = self
        installButton.action = #selector(installTapped)
        installButton.bezelStyle = .rounded
        installButton.keyEquivalent = "\r"

        spinner.style = .spinning
        spinner.controlSize = .small
        spinner.isDisplayedWhenStopped = false

        let topBar = NSStackView(views: [urlField, installButton, spinner])
        topBar.translatesAutoresizingMaskIntoConstraints = false
        topBar.orientation = .horizontal
        topBar.spacing = 8

        let column = NSTableColumn(identifier: NSUserInterfaceItemIdentifier("AppColumn"))
        column.title = "Installed PWAs"
        tableView.addTableColumn(column)
        tableView.headerView = nil
        tableView.rowHeight = 54
        tableView.usesAlternatingRowBackgroundColors = false
        tableView.selectionHighlightStyle = .regular
        tableView.dataSource = self
        tableView.delegate = self
        tableView.doubleAction = #selector(openSelectedTapped)
        tableView.target = self

        let scrollView = NSScrollView()
        scrollView.translatesAutoresizingMaskIntoConstraints = false
        scrollView.documentView = tableView
        scrollView.hasVerticalScroller = true
        scrollView.borderType = .bezelBorder

        openButton.target = self
        openButton.action = #selector(openSelectedTapped)
        openButton.bezelStyle = .rounded

        editButton.target = self
        editButton.action = #selector(editSelectedTapped)
        editButton.bezelStyle = .rounded

        reinstallButton.target = self
        reinstallButton.action = #selector(reinstallSelectedTapped)
        reinstallButton.bezelStyle = .rounded
        reinstallButton.toolTip = "Rebuild the app with this version of PWAge, keeping its settings and site data"

        uninstallButton.target = self
        uninstallButton.action = #selector(uninstallSelectedTapped)
        uninstallButton.bezelStyle = .rounded

        let folderButton = NSButton(
            title: "Open PWAgeApps Folder",
            target: self,
            action: #selector(openFolderTapped)
        )
        folderButton.bezelStyle = .rounded

        let bottomBar = NSStackView(views: [openButton, editButton, reinstallButton, uninstallButton, NSView(), folderButton])
        bottomBar.translatesAutoresizingMaskIntoConstraints = false
        bottomBar.orientation = .horizontal
        bottomBar.spacing = 8

        statusLabel.translatesAutoresizingMaskIntoConstraints = false
        statusLabel.font = .systemFont(ofSize: 12)
        statusLabel.textColor = .secondaryLabelColor
        statusLabel.lineBreakMode = .byTruncatingMiddle

        contentView.addSubview(topBar)
        contentView.addSubview(scrollView)
        contentView.addSubview(bottomBar)
        contentView.addSubview(statusLabel)

        NSLayoutConstraint.activate([
            topBar.topAnchor.constraint(equalTo: contentView.topAnchor, constant: 16),
            topBar.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 16),
            topBar.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -16),

            scrollView.topAnchor.constraint(equalTo: topBar.bottomAnchor, constant: 12),
            scrollView.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 16),
            scrollView.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -16),

            bottomBar.topAnchor.constraint(equalTo: scrollView.bottomAnchor, constant: 12),
            bottomBar.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 16),
            bottomBar.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -16),

            statusLabel.topAnchor.constraint(equalTo: bottomBar.bottomAnchor, constant: 8),
            statusLabel.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 16),
            statusLabel.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -16),
            statusLabel.bottomAnchor.constraint(equalTo: contentView.bottomAnchor, constant: -12)
        ])

        updateActionButtons()
    }

    private func reloadApps() {
        do {
            apps = try AppRegistry.shared.loadAll().sorted {
                $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending
            }
            if statusLabel.stringValue.isEmpty {
                statusLabel.stringValue = "Apps are installed in \(AppPaths.appsDirectory.path)"
            }
        } catch {
            apps = []
            statusLabel.stringValue = "Failed to read apps.json: \(error.localizedDescription)"
        }
        tableView.reloadData()
        updateActionButtons()
    }

    private func selectedApp() -> PWAApp? {
        let row = tableView.selectedRow
        guard row >= 0, row < apps.count else { return nil }
        return apps[row]
    }

    private func updateActionButtons() {
        let hasSelection = selectedApp() != nil
        openButton.isEnabled = hasSelection
        editButton.isEnabled = hasSelection
        reinstallButton.isEnabled = hasSelection
        uninstallButton.isEnabled = hasSelection
    }

    private func setBusy(_ busy: Bool) {
        urlField.isEnabled = !busy
        installButton.isEnabled = !busy
        if busy {
            spinner.startAnimation(nil)
        } else {
            spinner.stopAnimation(nil)
        }
    }

    @objc private func installTapped() {
        let raw = urlField.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !raw.isEmpty else { return }

        setBusy(true)
        statusLabel.stringValue = "Fetching manifest and icon..."

        Task { @MainActor in
            defer { setBusy(false) }
            do {
                let metadata = try await ManifestFetcher.fetch(from: raw)
                let bundleName = BundleGenerator.uniqueBundleName(for: metadata.name)
                let app = PWAApp(
                    id: UUID(),
                    name: metadata.name,
                    startURL: metadata.startURL,
                    scopeURL: metadata.scopeURL,
                    allowedHosts: [],
                    outOfScopeBehavior: .bar,
                    bundleName: bundleName,
                    createdAt: Date()
                )
                try BundleGenerator.createOrUpdateBundle(for: app, iconImage: metadata.iconImage)
                try AppRegistry.shared.upsert(app)
                urlField.stringValue = ""
                reloadApps()
                if let row = apps.firstIndex(where: { $0.id == app.id }) {
                    tableView.selectRowIndexes(IndexSet(integer: row), byExtendingSelection: false)
                    updateActionButtons()
                }
                statusLabel.stringValue = "Installed \(app.name) at \(app.bundleURL.path)"
            } catch {
                statusLabel.stringValue = "Install failed: \(error.localizedDescription)"
            }
        }
    }

    @objc private func openSelectedTapped() {
        guard let app = selectedApp() else { return }
        if !FileManager.default.fileExists(atPath: app.bundleURL.path) {
            do {
                try BundleGenerator.createOrUpdateBundle(for: app, iconImage: nil)
            } catch {
                statusLabel.stringValue = "Launch failed: \(error.localizedDescription)"
                return
            }
        }
        let config = NSWorkspace.OpenConfiguration()
        NSWorkspace.shared.openApplication(at: app.bundleURL, configuration: config) { [weak self] _, error in
            if let error {
                Task { @MainActor in
                    self?.statusLabel.stringValue = "Launch failed: \(error.localizedDescription)"
                }
            }
        }
    }

    @objc private func editSelectedTapped() {
        guard let app = selectedApp(), let parentWindow = window else { return }
        let previousURL = app.bundleURL
        let sheet = EditAppSheetController(app: app) { [weak self] updated in
            do {
                try BundleGenerator.createOrUpdateBundle(
                    for: updated,
                    iconImage: nil,
                    previousBundleURL: previousURL
                )
                try AppRegistry.shared.upsert(updated)
                self?.reloadApps()
                self?.statusLabel.stringValue = "Updated \(updated.name)"
            } catch {
                self?.statusLabel.stringValue = "Update failed: \(error.localizedDescription)"
            }
        }
        editSheetController = sheet
        if let sheetWindow = sheet.window {
            parentWindow.beginSheet(sheetWindow) { [weak self] _ in
                self?.editSheetController = nil
            }
        }
    }

    @objc private func reinstallSelectedTapped() {
        guard let app = selectedApp() else { return }
        do {
            try BundleGenerator.createOrUpdateBundle(for: app, iconImage: nil)
            reloadApps()
            let running = !NSRunningApplication.runningApplications(withBundleIdentifier: app.bundleIdentifier).isEmpty
            statusLabel.stringValue = running
                ? "Reinstalled \(app.name). Quit and reopen it to use the new version."
                : "Reinstalled \(app.name)"
        } catch {
            statusLabel.stringValue = "Reinstall failed: \(error.localizedDescription)"
        }
    }

    @objc private func uninstallSelectedTapped() {
        guard let app = selectedApp() else { return }
        do {
            try BundleGenerator.removeApp(app)
            try AppRegistry.shared.remove(id: app.id)
            reloadApps()
            statusLabel.stringValue = "Removed \(app.name)"
        } catch {
            statusLabel.stringValue = "Remove failed: \(error.localizedDescription)"
        }
    }

    @objc private func openFolderTapped() {
        try? FileManager.default.createDirectory(at: AppPaths.appsDirectory, withIntermediateDirectories: true)
        NSWorkspace.shared.open(AppPaths.appsDirectory)
    }

    func numberOfRows(in tableView: NSTableView) -> Int {
        apps.count
    }

    func tableView(_ tableView: NSTableView, viewFor tableColumn: NSTableColumn?, row: Int) -> NSView? {
        let app = apps[row]
        let id = NSUserInterfaceItemIdentifier("AppCell")
        let cell: NSTableCellView
        if let reused = tableView.makeView(withIdentifier: id, owner: self) as? NSTableCellView {
            cell = reused
        } else {
            cell = makeCellView(identifier: id)
        }

        let iconView = cell.imageView
        if FileManager.default.fileExists(atPath: app.bundleURL.path) {
            iconView?.image = NSWorkspace.shared.icon(forFile: app.bundleURL.path)
        } else {
            iconView?.image = IconBuilder.renderMonogramIcon(for: app.name)
        }

        if let titleField = cell.viewWithTag(1) as? NSTextField {
            titleField.stringValue = app.name
        }
        if let subtitleField = cell.viewWithTag(2) as? NSTextField {
            subtitleField.stringValue = "\(app.startURL.absoluteString)  ·  \(app.outOfScopeBehavior.displayName)"
        }
        return cell
    }

    func tableViewSelectionDidChange(_ notification: Notification) {
        updateActionButtons()
    }

    private func makeCellView(identifier: NSUserInterfaceItemIdentifier) -> NSTableCellView {
        let cell = NSTableCellView()
        cell.identifier = identifier

        let iconView = NSImageView()
        iconView.translatesAutoresizingMaskIntoConstraints = false
        iconView.imageScaling = .scaleProportionallyUpOrDown
        cell.imageView = iconView

        let titleField = NSTextField(labelWithString: "")
        titleField.translatesAutoresizingMaskIntoConstraints = false
        titleField.font = .systemFont(ofSize: 13, weight: .semibold)
        titleField.lineBreakMode = .byTruncatingTail
        titleField.tag = 1

        let subtitleField = NSTextField(labelWithString: "")
        subtitleField.translatesAutoresizingMaskIntoConstraints = false
        subtitleField.font = .systemFont(ofSize: 11)
        subtitleField.textColor = .secondaryLabelColor
        subtitleField.lineBreakMode = .byTruncatingMiddle
        subtitleField.tag = 2

        let textStack = NSStackView(views: [titleField, subtitleField])
        textStack.translatesAutoresizingMaskIntoConstraints = false
        textStack.orientation = .vertical
        textStack.alignment = .leading
        textStack.spacing = 2

        cell.addSubview(iconView)
        cell.addSubview(textStack)

        NSLayoutConstraint.activate([
            iconView.leadingAnchor.constraint(equalTo: cell.leadingAnchor, constant: 8),
            iconView.centerYAnchor.constraint(equalTo: cell.centerYAnchor),
            iconView.widthAnchor.constraint(equalToConstant: 36),
            iconView.heightAnchor.constraint(equalToConstant: 36),

            textStack.leadingAnchor.constraint(equalTo: iconView.trailingAnchor, constant: 10),
            textStack.trailingAnchor.constraint(equalTo: cell.trailingAnchor, constant: -8),
            textStack.centerYAnchor.constraint(equalTo: cell.centerYAnchor)
        ])
        return cell
    }
}
