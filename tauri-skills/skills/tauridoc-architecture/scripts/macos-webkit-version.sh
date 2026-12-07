#!/bin/sh
# Prints the WebKit version used by WKWebView on this macOS - from references/reference/webview-versions.md
awk '/CFBundleVersion/{getline;gsub(/<[^>]*>/,"");print}' /System/Library/Frameworks/WebKit.framework/Resources/Info.plist
