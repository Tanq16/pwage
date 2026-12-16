import AppKit

enum MenuBuilder {
    static func buildMainMenu(appName: String, hostController: HostWindowController?) -> NSMenu {
        let mainMenu = NSMenu()

        let appMenuItem = NSMenuItem()
        let appMenu = NSMenu(title: appName)
        appMenu.addItem(withTitle: "About \(appName)", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Hide \(appName)", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = appMenu.addItem(withTitle: "Hide Others", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(withTitle: "Show All", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit \(appName)", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appMenuItem.submenu = appMenu
        mainMenu.addItem(appMenuItem)

        let editMenuItem = NSMenuItem()
        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(.separator())
        editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        if let hostController {
            editMenu.addItem(.separator())
            let findItem = editMenu.addItem(withTitle: "Find…", action: #selector(HostWindowController.showFindBar(_:)), keyEquivalent: "f")
            findItem.target = hostController
        }
        editMenuItem.submenu = editMenu
        mainMenu.addItem(editMenuItem)

        if let hostController {
            let viewMenuItem = NSMenuItem()
            let viewMenu = NSMenu(title: "View")

            let backItem = viewMenu.addItem(withTitle: "Back", action: #selector(HostWindowController.goBack(_:)), keyEquivalent: "")
            backItem.target = hostController
            let forwardItem = viewMenu.addItem(withTitle: "Forward", action: #selector(HostWindowController.goForward(_:)), keyEquivalent: "")
            forwardItem.target = hostController
            let homeItem = viewMenu.addItem(withTitle: "Home", action: #selector(HostWindowController.goHome(_:)), keyEquivalent: "H")
            homeItem.target = hostController

            viewMenu.addItem(.separator())

            let reloadItem = viewMenu.addItem(withTitle: "Reload", action: #selector(HostWindowController.reloadPage(_:)), keyEquivalent: "r")
            reloadItem.target = hostController
            let hardReloadItem = viewMenu.addItem(withTitle: "Hard Reload", action: #selector(HostWindowController.hardReloadPage(_:)), keyEquivalent: "R")
            hardReloadItem.target = hostController

            viewMenu.addItem(.separator())

            let copyURLItem = viewMenu.addItem(withTitle: "Copy Current URL", action: #selector(HostWindowController.copyCurrentURL(_:)), keyEquivalent: "C")
            copyURLItem.target = hostController
            let openBrowserItem = viewMenu.addItem(withTitle: "Open in Default Browser", action: #selector(HostWindowController.openInDefaultBrowser(_:)), keyEquivalent: "O")
            openBrowserItem.target = hostController

            viewMenu.addItem(.separator())

            let actualSizeItem = viewMenu.addItem(withTitle: "Actual Size", action: #selector(HostWindowController.resetZoom(_:)), keyEquivalent: "0")
            actualSizeItem.target = hostController
            let zoomInItem = viewMenu.addItem(withTitle: "Zoom In", action: #selector(HostWindowController.zoomIn(_:)), keyEquivalent: "+")
            zoomInItem.target = hostController
            let zoomOutItem = viewMenu.addItem(withTitle: "Zoom Out", action: #selector(HostWindowController.zoomOut(_:)), keyEquivalent: "-")
            zoomOutItem.target = hostController

            viewMenuItem.submenu = viewMenu
            mainMenu.addItem(viewMenuItem)
        }

        let windowMenuItem = NSMenuItem()
        let windowMenu = NSMenu(title: "Window")
        windowMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windowMenu.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")

        if let hostController {
            let fillItem = windowMenu.addItem(withTitle: "Fill Screen", action: #selector(HostWindowController.fillScreen(_:)), keyEquivalent: "F")
            fillItem.target = hostController
            let centerItem = windowMenu.addItem(withTitle: "Center", action: #selector(HostWindowController.centerWindow(_:)), keyEquivalent: "")
            centerItem.target = hostController
        }

        let winFullScreenItem = windowMenu.addItem(withTitle: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        winFullScreenItem.keyEquivalentModifierMask = [.command, .control]

        windowMenu.addItem(.separator())
        windowMenu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        windowMenu.addItem(withTitle: "Bring All to Front", action: #selector(NSApplication.arrangeInFront(_:)), keyEquivalent: "")

        windowMenuItem.submenu = windowMenu
        mainMenu.addItem(windowMenuItem)
        NSApp.windowsMenu = windowMenu

        return mainMenu
    }
}
