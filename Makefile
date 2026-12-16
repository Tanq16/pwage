.PHONY: help assets icons font verify-assets electron build run install dmg clean

APP_NAME := PWAge
VERSION  := $(shell node -p "require('./package.json').version")

TAILWIND_VERSION := 4.3.5
LUCIDE_VERSION   := 1.77.0

ICONS := check circle-alert copy eye eye-off info loader-circle x \
         app-window chevron-left circle-check download external-link folder-open globe \
         mouse-pointer-2 panel-top pencil refresh-cw search trash-2

BUILD_DIR  := build
APP_BUNDLE := $(BUILD_DIR)/$(APP_NAME).app
CONTENTS   := $(APP_BUNDLE)/Contents
PLIST      := $(CONTENTS)/Info.plist
FRAMEWORK  := $(CONTENTS)/Frameworks/Electron Framework.framework
ELECTRON   := node_modules/electron/dist/Electron.app
DMG        := $(BUILD_DIR)/$(APP_NAME).dmg

VENDOR_DIR := src/ui/vendor
JS_DIR     := $(VENDOR_DIR)/js
CSS_DIR    := $(VENDOR_DIR)/css
FONTS_DIR  := $(VENDOR_DIR)/fonts
STAMP      := $(VENDOR_DIR)/.assets-stamp

TAILWIND_PLATFORM := $(if $(filter Darwin,$(shell uname -s)),macos,linux)-$(if $(filter arm64 aarch64,$(shell uname -m)),arm64,x64)$(if $(wildcard /lib/ld-musl-*),-musl)
TAILWIND     := .tools/tailwindcss-$(TAILWIND_VERSION)-$(TAILWIND_PLATFORM)
TAILWIND_IN  := src/ui/tailwind.css
TAILWIND_OUT := $(CSS_DIR)/tailwind.css
APP_SOURCES  := $(shell find src/ui -path $(VENDOR_DIR) -prune -o -type f \( -name '*.html' -o -name '*.js' \) -print)

export electron_config_cache := $(CURDIR)/$(BUILD_DIR)/cache

# Google Fonts serves woff2 only to a browser User-Agent and ttf to any other.
UA := Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36

CYAN  := \033[0;36m
GREEN := \033[0;32m
NC    := \033[0m

help: ## Show this help
	@echo "$(CYAN)Available targets:$(NC)"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  $(GREEN)%-20s$(NC) %s\n", $$1, $$2}'

.DEFAULT_GOAL := help

assets: $(STAMP) $(TAILWIND_OUT) ## Download pinned frontend assets and compile the stylesheet (never committed)
	@:

$(STAMP): $(MAKEFILE_LIST)
	@mkdir -p $(JS_DIR) $(CSS_DIR) $(FONTS_DIR)
	@$(MAKE) --no-print-directory icons
	@$(MAKE) --no-print-directory font FAMILY="Inter" SLUG=inter WEIGHTS="400;500;600;700"
	@$(MAKE) --no-print-directory font FAMILY="Google+Sans" SLUG=google-sans WEIGHTS="400;500;700"
	@$(MAKE) --no-print-directory font FAMILY="JetBrains+Mono" SLUG=jetbrains-mono WEIGHTS="400;700"
	@touch $(STAMP)
	@echo "$(GREEN)Assets downloaded$(NC)"

font:
	@curl -sfL -H "User-Agent: $(UA)" \
	  "https://fonts.googleapis.com/css2?family=$(FAMILY):wght@$(WEIGHTS)&display=swap" \
	  -o "$(CSS_DIR)/$(SLUG).raw"
	@awk -v slug="$(SLUG)" -v css="$(CSS_DIR)/$(SLUG).css" ' \
	  /^\/\* /{keep = ($$0 ~ /^\/\* latin(-ext)? \*\/$$/)} \
	  !keep {next} \
	  match($$0, /https:\/\/fonts\.gstatic\.com\/[^)]*/) { \
	    url = substr($$0, RSTART, RLENGTH); \
	    if (!(url in name)) { name[url] = slug "-" (++n) ".woff2"; print url, name[url] } \
	    $$0 = substr($$0, 1, RSTART - 1) "../fonts/" name[url] substr($$0, RSTART + RLENGTH) \
	  } \
	  {print > css}' "$(CSS_DIR)/$(SLUG).raw" \
	  | xargs -P 8 -n 2 sh -c 'curl -sfL "$$1" -o "$(FONTS_DIR)/$$2"' _
	@rm -f "$(CSS_DIR)/$(SLUG).raw"

icons:
	@set -e; out="$(JS_DIR)/icons.js.part"; trap 'rm -f "$$out"' EXIT; \
	printf '/* @license lucide-static %s - ISC */\nconst ICONS = {\n' "$(LUCIDE_VERSION)" > "$$out"; \
	for n in $(ICONS); do \
	  svg="$$(curl -sfL "https://cdn.jsdelivr.net/npm/lucide-static@$(LUCIDE_VERSION)/icons/$$n.svg")" || { echo "icon $$n is not in lucide-static $(LUCIDE_VERSION)"; exit 1; }; \
	  printf "    '%s': '%s',\n" "$$n" "$$(printf '%s' "$$svg" | grep -v '^<!--' | tr -s ' \n' ' ')" >> "$$out"; \
	done; \
	echo '};' >> "$$out"; \
	mv "$$out" "$(JS_DIR)/icons.js"

$(TAILWIND):
	@mkdir -p .tools
	@curl -sfL "https://github.com/tailwindlabs/tailwindcss/releases/download/v$(TAILWIND_VERSION)/tailwindcss-$(TAILWIND_PLATFORM)" -o "$@.part"
	@chmod +x "$@.part" && mv "$@.part" "$@"

$(TAILWIND_OUT): $(TAILWIND) $(TAILWIND_IN) $(APP_SOURCES) $(STAMP)
	@$(TAILWIND) -i $(TAILWIND_IN) -o $@ --minify --silent && touch $@

verify-assets: ## Fail early if the frontend is missing an asset
	@test -s $(TAILWIND_OUT) || (echo "tailwind.css missing, run 'make assets'" && exit 1)
	@test -s $(JS_DIR)/icons.js || (echo "icons.js missing, run 'make assets'" && exit 1)
	@test -s $(CSS_DIR)/inter.css || (echo "inter.css missing, run 'make assets'" && exit 1)
	@test -s $(CSS_DIR)/google-sans.css || (echo "google-sans.css missing, run 'make assets'" && exit 1)
	@test -s $(CSS_DIR)/jetbrains-mono.css || (echo "jetbrains-mono.css missing, run 'make assets'" && exit 1)

electron: $(ELECTRON) ## Install the pinned Electron into node_modules

$(ELECTRON): package.json package-lock.json
	@npm ci --no-audit --no-fund --silent
	@ELECTRON_GET_NO_PROGRESS=1 node node_modules/electron/install.js
	@touch $(ELECTRON)

build: assets verify-assets $(ELECTRON) ## Build build/PWAge.app
	@rm -rf $(APP_BUNDLE)
	@mkdir -p $(BUILD_DIR)
	@cp -c -R $(ELECTRON) $(APP_BUNDLE)
	@rm -f $(CONTENTS)/Resources/default_app.asar $(CONTENTS)/Resources/electron.icns
	@mkdir -p $(CONTENTS)/Resources/app
	@cp -R src package.json $(CONTENTS)/Resources/app/
	@node scripts/fuses.js "$(FRAMEWORK)/Electron Framework"
	@node_modules/.bin/electron scripts/make-icon.js src/ui/logo.svg $(CONTENTS)/Resources/AppIcon.icns
	@plutil -remove ElectronAsarIntegrity $(PLIST)
	@plutil -replace CFBundleIdentifier -string com.pwage.manager $(PLIST)
	@plutil -replace CFBundleName -string $(APP_NAME) $(PLIST)
	@plutil -replace CFBundleDisplayName -string $(APP_NAME) $(PLIST)
	@plutil -replace CFBundleIconFile -string AppIcon $(PLIST)
	@plutil -replace CFBundleShortVersionString -string $(VERSION) $(PLIST)
	@plutil -replace CFBundleVersion -string $(VERSION) $(PLIST)
	@codesign --force --deep --sign - $(APP_BUNDLE) 2>/dev/null
	@codesign --verify --strict --deep $(APP_BUNDLE)
	@echo "$(GREEN)Built: $(APP_BUNDLE)$(NC)"

run: build ## Build and open the manager
	@open $(APP_BUNDLE)

install: build ## Build and copy PWAge.app to /Applications
	@rm -rf /Applications/$(APP_NAME).app
	@ditto $(APP_BUNDLE) /Applications/$(APP_NAME).app
	@echo "$(GREEN)Installed: /Applications/$(APP_NAME).app$(NC)"

dmg: build ## Package build/PWAge.app into build/PWAge.dmg
	@rm -rf $(BUILD_DIR)/dmg $(DMG)
	@mkdir -p $(BUILD_DIR)/dmg
	@cp -c -R $(APP_BUNDLE) $(BUILD_DIR)/dmg/
	@ln -s /Applications $(BUILD_DIR)/dmg/Applications
	@hdiutil create -quiet -volname $(APP_NAME) -srcfolder $(BUILD_DIR)/dmg -ov -format UDZO $(DMG)
	@rm -rf $(BUILD_DIR)/dmg
	@echo "$(GREEN)Built: $(DMG)$(NC)"

clean: ## Remove build output, node_modules, and downloaded assets
	@rm -rf $(BUILD_DIR) node_modules $(VENDOR_DIR)
	@echo "$(GREEN)Cleaned$(NC)"
