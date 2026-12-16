import AppKit

final class FindBarView: NSVisualEffectView, NSSearchFieldDelegate {
    var onQueryChange: ((String) -> Void)?
    var onStep: ((String, Bool) -> Void)?
    var onClose: (() -> Void)?

    private let field = NSSearchField()
    private let countLabel = NSTextField(labelWithString: "")
    private let separator = NSBox()

    var query: String { field.stringValue }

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

    func focus() {
        window?.makeFirstResponder(field)
        field.currentEditor()?.selectAll(nil)
    }

    func showMatches(_ matches: Int, index: Int, limit: Int) {
        if matches == 0 {
            countLabel.stringValue = "No results"
        } else if matches > limit {
            countLabel.stringValue = "More than \(limit) matches"
        } else if (0..<matches).contains(index) {
            countLabel.stringValue = "\(index + 1) of \(matches)"
        } else {
            countLabel.stringValue = "\(matches) matches"
        }
    }

    func clearMatches() {
        countLabel.stringValue = ""
    }

    private func setupUI() {
        field.placeholderString = "Find on page"
        field.delegate = self
        field.translatesAutoresizingMaskIntoConstraints = false

        countLabel.font = .systemFont(ofSize: 11)
        countLabel.textColor = .secondaryLabelColor
        countLabel.alignment = .right

        let stack = NSStackView(views: [NSView(), countLabel, field])
        stack.translatesAutoresizingMaskIntoConstraints = false
        stack.orientation = .horizontal
        stack.alignment = .centerY
        stack.spacing = 8

        separator.translatesAutoresizingMaskIntoConstraints = false
        separator.boxType = .separator

        addSubview(stack)
        addSubview(separator)

        NSLayoutConstraint.activate([
            field.widthAnchor.constraint(equalToConstant: 260),

            stack.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 10),
            stack.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -10),
            stack.centerYAnchor.constraint(equalTo: centerYAnchor),

            separator.leadingAnchor.constraint(equalTo: leadingAnchor),
            separator.trailingAnchor.constraint(equalTo: trailingAnchor),
            separator.bottomAnchor.constraint(equalTo: bottomAnchor),
            separator.heightAnchor.constraint(equalToConstant: 1)
        ])
    }

    func controlTextDidChange(_ notification: Notification) {
        onQueryChange?(field.stringValue)
    }

    func control(_ control: NSControl, textView: NSTextView, doCommandBy commandSelector: Selector) -> Bool {
        switch commandSelector {
        case #selector(NSResponder.insertNewline(_:)):
            let backwards = NSApp.currentEvent?.modifierFlags.contains(.shift) ?? false
            onStep?(field.stringValue, backwards)
            return true
        case #selector(NSResponder.cancelOperation(_:)):
            onClose?()
            return true
        default:
            return false
        }
    }
}
