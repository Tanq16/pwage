import AppKit
import WebKit

private let findMatchLimit = 1000

final class HostWindowController: NSWindowController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private let app: PWAApp
    private let webView: WKWebView
    private let outsideBar = OutsideAppBarView()
    private var barHeightConstraint: NSLayoutConstraint!
    private let findBar = FindBarView()
    private var findBarHeightConstraint: NSLayoutConstraint!
    private let findObserver = FindMatchesObserver()
    private var urlObservation: NSKeyValueObservation?
    private var lastInScopeURL: URL

    init(app: PWAApp) {
        self.app = app
        self.lastInScopeURL = app.startURL

        let config = WKWebViewConfiguration()
        config.websiteDataStore = WKWebsiteDataStore(forIdentifier: app.id)
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsInlinePredictions = false
        config.preferences.inactiveSchedulingPolicy = .none
        config.preferences.isElementFullscreenEnabled = true
        config.preferences.setFeature("PreferPageRenderingUpdatesNear60FPSEnabled", enabled: false)
        config.preferences.setFeature("BackspaceKeyNavigationEnabled", enabled: false)
        config.userContentController.addUserScript(WKUserScript(
            source: Self.blockCommandArrowNavigationScript,
            injectionTime: .atDocumentStart,
            forMainFrameOnly: false
        ))

        self.webView = WKWebView(frame: .zero, configuration: config)

        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1200, height: 800),
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        window.title = app.name
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.isMovableByWindowBackground = false
        window.collectionBehavior = [.fullScreenPrimary]
        window.minSize = NSSize(width: 480, height: 360)
        window.center()
        window.setFrameAutosaveName("PWAgeWindow-\(app.id.uuidString)")

        window.standardWindowButton(.closeButton)?.isHidden = true
        window.standardWindowButton(.miniaturizeButton)?.isHidden = true
        window.standardWindowButton(.zoomButton)?.isHidden = true

        super.init(window: window)
        setupViews()
        setupWebView()
        webView.load(URLRequest(url: app.startURL))
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    deinit {
        urlObservation?.invalidate()
    }

    private func setupViews() {
        guard let contentView = window?.contentView else { return }

        outsideBar.translatesAutoresizingMaskIntoConstraints = false
        outsideBar.isHidden = true
        outsideBar.onBack = { [weak self] in
            self?.goBack(nil)
        }
        outsideBar.onOpenInBrowser = { [weak self] in
            guard let self else { return }
            if let url = self.webView.url {
                NSWorkspace.shared.open(url)
            }
            self.returnToApp()
        }
        outsideBar.onClose = { [weak self] in
            self?.returnToApp()
        }

        findBar.translatesAutoresizingMaskIntoConstraints = false
        findBar.isHidden = true
        findBar.onQueryChange = { [weak self] query in
            self?.webView.collapseSelectionToStart()
            self?.find(query, backwards: false)
        }
        findBar.onStep = { [weak self] query, backwards in
            self?.find(query, backwards: backwards)
        }
        findBar.onClose = { [weak self] in
            self?.closeFindBar()
        }

        webView.translatesAutoresizingMaskIntoConstraints = false

        contentView.addSubview(outsideBar)
        contentView.addSubview(findBar)
        contentView.addSubview(webView)

        barHeightConstraint = outsideBar.heightAnchor.constraint(equalToConstant: 0)
        findBarHeightConstraint = findBar.heightAnchor.constraint(equalToConstant: 0)

        NSLayoutConstraint.activate([
            outsideBar.topAnchor.constraint(equalTo: contentView.topAnchor),
            outsideBar.leadingAnchor.constraint(equalTo: contentView.leadingAnchor),
            outsideBar.trailingAnchor.constraint(equalTo: contentView.trailingAnchor),
            barHeightConstraint,

            findBar.topAnchor.constraint(equalTo: outsideBar.bottomAnchor),
            findBar.leadingAnchor.constraint(equalTo: contentView.leadingAnchor),
            findBar.trailingAnchor.constraint(equalTo: contentView.trailingAnchor),
            findBarHeightConstraint,

            webView.topAnchor.constraint(equalTo: findBar.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: contentView.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: contentView.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: contentView.bottomAnchor)
        ])
    }

    private func setupWebView() {
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.allowsMagnification = false
        webView.isInspectable = true
        webView.setFindDelegate(findObserver)
        findObserver.onMatches = { [weak self] query, matches, index in
            guard let self, query == self.findBar.query else { return }
            self.findBar.showMatches(matches, index: index, limit: findMatchLimit)
        }

        urlObservation = webView.observe(\.url, options: [.new]) { [weak self] webView, _ in
            Task { @MainActor in
                self?.updateOutsideBar(for: webView.url)
            }
        }
    }

    private func updateOutsideBar(for url: URL?) {
        guard let url else {
            setOutsideBarVisible(false, url: nil)
            return
        }
        if let scheme = url.scheme?.lowercased(), scheme == "about" || scheme == "blob" || scheme == "data" {
            return
        }
        if app.isInScope(url) {
            lastInScopeURL = url
            setOutsideBarVisible(false, url: nil)
        } else {
            setOutsideBarVisible(true, url: url)
        }
    }

    private func setOutsideBarVisible(_ visible: Bool, url: URL?) {
        outsideBar.isHidden = !visible
        barHeightConstraint.constant = visible ? 32 : 0
        if visible {
            outsideBar.update(url: url, canGoBack: webView.canGoBack)
        }
    }

    private func returnToApp() {
        for item in webView.backForwardList.backList.reversed() {
            if app.isInScope(item.url) {
                webView.go(to: item)
                return
            }
        }
        webView.load(URLRequest(url: lastInScopeURL))
    }

    @objc func showFindBar(_ sender: Any?) {
        findBar.isHidden = false
        findBarHeightConstraint.constant = 36
        findBar.focus()
    }

    private func closeFindBar() {
        webView.hideFindUI()
        findBar.clearMatches()
        findBar.isHidden = true
        findBarHeightConstraint.constant = 0
        window?.makeFirstResponder(webView)
    }

    private func find(_ query: String, backwards: Bool) {
        guard !query.isEmpty else {
            webView.hideFindUI()
            findBar.clearMatches()
            return
        }
        webView.findInPage(query, backwards: backwards)
    }

    @objc func goBack(_ sender: Any?) {
        if webView.canGoBack {
            webView.goBack()
        }
    }

    @objc func goForward(_ sender: Any?) {
        if webView.canGoForward {
            webView.goForward()
        }
    }

    @objc func reloadPage(_ sender: Any?) {
        webView.reload()
    }

    @objc func hardReloadPage(_ sender: Any?) {
        webView.reloadFromOrigin()
    }

    @objc func goHome(_ sender: Any?) {
        webView.load(URLRequest(url: app.startURL))
    }

    @objc func copyCurrentURL(_ sender: Any?) {
        guard let url = webView.url?.absoluteString else { return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(url, forType: .string)
    }

    @objc func openInDefaultBrowser(_ sender: Any?) {
        guard let url = webView.url else { return }
        NSWorkspace.shared.open(url)
    }

    @objc func zoomIn(_ sender: Any?) {
        webView.pageZoom = min(webView.pageZoom + 0.1, 3.0)
    }

    @objc func zoomOut(_ sender: Any?) {
        webView.pageZoom = max(webView.pageZoom - 0.1, 0.5)
    }

    @objc func resetZoom(_ sender: Any?) {
        webView.pageZoom = 1.0
    }

    @objc func fillScreen(_ sender: Any?) {
        guard let window, let screen = window.screen ?? NSScreen.main else { return }
        window.setFrame(screen.visibleFrame, display: true, animate: true)
    }

    @objc func centerWindow(_ sender: Any?) {
        window?.center()
    }

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if let url = navigationAction.request.url, url.absoluteString != "about:blank" {
            NSWorkspace.shared.open(url)
        }
        return nil
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.allow)
            return
        }

        if let targetFrame = navigationAction.targetFrame, !targetFrame.isMainFrame {
            decisionHandler(.allow)
            return
        }

        let scheme = url.scheme?.lowercased() ?? ""
        if scheme == "about" || scheme == "blob" || scheme == "data" {
            decisionHandler(.allow)
            return
        }
        if scheme != "http" && scheme != "https" {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }

        if navigationAction.targetFrame == nil {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }

        if navigationAction.navigationType == .linkActivated,
           navigationAction.modifierFlags.contains(.command) {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }

        if app.isInScope(url) {
            decisionHandler(.allow)
            return
        }

        if navigationAction.navigationType == .linkActivated && app.outOfScopeBehavior == .browser {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }

        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        updateOutsideBar(for: webView.url)
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationResponse: WKNavigationResponse,
        decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void
    ) {
        if navigationResponse.canShowMIMEType {
            decisionHandler(.allow)
        } else {
            decisionHandler(.download)
        }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(
        _ download: WKDownload,
        decideDestinationUsing response: URLResponse,
        suggestedFilename: String,
        completionHandler: @escaping (URL?) -> Void
    ) {
        let downloadsDir = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first!
        let baseName = URL(fileURLWithPath: suggestedFilename).lastPathComponent
        let safeFilename = (baseName.isEmpty || baseName == "." || baseName == "..") ? "download" : baseName
        var destination = downloadsDir.appendingPathComponent(safeFilename)
        let ext = destination.pathExtension
        let stem = destination.deletingPathExtension().lastPathComponent
        var counter = 1
        while FileManager.default.fileExists(atPath: destination.path) {
            let nextName = ext.isEmpty ? "\(stem) (\(counter))" : "\(stem) (\(counter)).\(ext)"
            destination = downloadsDir.appendingPathComponent(nextName)
            counter += 1
        }
        completionHandler(destination)
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptAlertPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping () -> Void
    ) {
        let alert = NSAlert()
        alert.messageText = app.name
        alert.informativeText = message
        alert.addButton(withTitle: "OK")
        if let window {
            alert.beginSheetModal(for: window) { _ in completionHandler() }
        } else {
            alert.runModal()
            completionHandler()
        }
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptConfirmPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping (Bool) -> Void
    ) {
        let alert = NSAlert()
        alert.messageText = app.name
        alert.informativeText = message
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "Cancel")
        if let window {
            alert.beginSheetModal(for: window) { response in
                completionHandler(response == .alertFirstButtonReturn)
            }
        } else {
            completionHandler(alert.runModal() == .alertFirstButtonReturn)
        }
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptTextInputPanelWithPrompt prompt: String,
        defaultText: String?,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping (String?) -> Void
    ) {
        let alert = NSAlert()
        alert.messageText = app.name
        alert.informativeText = prompt
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "Cancel")
        let input = NSTextField(frame: NSRect(x: 0, y: 0, width: 280, height: 24))
        input.stringValue = defaultText ?? ""
        alert.accessoryView = input
        if let window {
            alert.beginSheetModal(for: window) { response in
                completionHandler(response == .alertFirstButtonReturn ? input.stringValue : nil)
            }
        } else {
            let response = alert.runModal()
            completionHandler(response == .alertFirstButtonReturn ? input.stringValue : nil)
        }
    }

    func webView(
        _ webView: WKWebView,
        runOpenPanelWith parameters: WKOpenPanelParameters,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping ([URL]?) -> Void
    ) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        panel.canChooseFiles = true
        if let window {
            panel.beginSheetModal(for: window) { response in
                completionHandler(response == .OK ? panel.urls : nil)
            }
        } else {
            completionHandler(panel.runModal() == .OK ? panel.urls : nil)
        }
    }
}

private extension HostWindowController {
    static let blockCommandArrowNavigationScript = """
    addEventListener('keydown', (e) => {
        if (!e.metaKey || e.shiftKey || e.altKey || e.ctrlKey) return;
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const target = e.composedPath()[0];
        const nonText = ['checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image'];
        if (target.isContentEditable || target instanceof HTMLTextAreaElement) return;
        if (target instanceof HTMLInputElement && !nonText.includes(target.type)) return;
        e.preventDefault();
    });
    """
}

private final class FindMatchesObserver: NSObject {
    var onMatches: ((String, Int, Int) -> Void)?

    @objc(_webView:didFindMatches:forString:withMatchIndex:)
    func webView(_ webView: WKWebView, didFindMatches matches: UInt, for string: String, withMatchIndex index: Int) {
        onMatches?(string, Int(matches), index)
    }

    @objc(_webView:didFailToFindString:)
    func webView(_ webView: WKWebView, didFailToFind string: String) {
        onMatches?(string, 0, -1)
    }
}

private extension WKWebView {
    func setFindDelegate(_ delegate: NSObject) {
        let selector = NSSelectorFromString("_setFindDelegate:")
        guard responds(to: selector) else { return }
        perform(selector, with: delegate)
    }

    func findInPage(_ query: String, backwards: Bool) {
        let selector = NSSelectorFromString("_findString:options:maxCount:")
        guard responds(to: selector) else {
            let configuration = WKFindConfiguration()
            configuration.backwards = backwards
            find(query, configuration: configuration) { _ in }
            return
        }
        let caseInsensitive: UInt = 1 << 0
        let backwardsOption: UInt = 1 << 3
        let wrapAround: UInt = 1 << 4
        let showFindIndicator: UInt = 1 << 6
        let showHighlight: UInt = 1 << 7
        let determineMatchIndex: UInt = 1 << 9
        var options = caseInsensitive | wrapAround | showFindIndicator | showHighlight | determineMatchIndex
        if backwards {
            options |= backwardsOption
        }
        typealias FindString = @convention(c) (AnyObject, Selector, NSString, UInt, UInt) -> Void
        unsafeBitCast(method(for: selector), to: FindString.self)(self, selector, query as NSString, options, UInt(findMatchLimit))
    }

    func hideFindUI() {
        let selector = NSSelectorFromString("_hideFindUI")
        if responds(to: selector) {
            perform(selector)
        }
        evaluateJavaScript("getSelection().removeAllRanges()")
    }

    func collapseSelectionToStart() {
        evaluateJavaScript("getSelection().rangeCount && getSelection().collapseToStart()")
    }
}

private extension WKPreferences {
    func setFeature(_ key: String, enabled: Bool) {
        let list = NSSelectorFromString("_features")
        guard WKPreferences.responds(to: list) else { return }
        let features = WKPreferences.perform(list)?.takeUnretainedValue() as? [NSObject] ?? []
        guard let feature = features.first(where: { $0.value(forKey: "key") as? String == key }) else { return }
        let selector = NSSelectorFromString("_setEnabled:forFeature:")
        guard responds(to: selector) else { return }
        // perform(_:with:with:) would pass the Bool as an object pointer, which WebKit reads as YES.
        typealias SetEnabled = @convention(c) (AnyObject, Selector, Bool, AnyObject) -> Void
        unsafeBitCast(method(for: selector), to: SetEnabled.self)(self, selector, enabled, feature)
    }
}
