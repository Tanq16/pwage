import AppKit

final class AppDelegate: NSObject, NSApplicationDelegate {
    private var managerController: ManagerWindowController?
    private var hostController: HostWindowController?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)

        if let app = resolveHostedApp() {
            let controller = HostWindowController(app: app)
            hostController = controller
            NSApp.mainMenu = MenuBuilder.buildMainMenu(appName: app.name, hostController: controller)
            controller.showWindow(nil)
            controller.window?.makeKeyAndOrderFront(nil)
        } else {
            let controller = ManagerWindowController()
            managerController = controller
            NSApp.mainMenu = MenuBuilder.buildMainMenu(appName: "PWAge", hostController: nil)
            controller.showWindow(nil)
            controller.window?.makeKeyAndOrderFront(nil)
        }

        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if let window = hostController?.window ?? managerController?.window {
            window.deminiaturize(nil)
            window.makeKeyAndOrderFront(nil)
        }
        return true
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    private func resolveHostedApp() -> PWAApp? {
        if let appIDString = hostedAppID(), let uuid = UUID(uuidString: appIDString) {
            if let fromRegistry = AppRegistry.shared.find(id: uuid) {
                return fromRegistry
            }
        }
        if let bundledConfig = Bundle.main.url(forResource: "app", withExtension: "json") {
            return AppRegistry.shared.decodeApp(from: bundledConfig)
        }
        return nil
    }

    private func hostedAppID() -> String? {
        if let plistID = Bundle.main.object(forInfoDictionaryKey: "PWAgeAppID") as? String, !plistID.isEmpty {
            return plistID
        }
        let args = CommandLine.arguments
        if let flagIdx = args.firstIndex(of: "--app-id"), args.indices.contains(flagIdx + 1) {
            return args[flagIdx + 1]
        }
        return nil
    }
}
