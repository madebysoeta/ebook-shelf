#!/bin/sh
# Cloudflare Pages に置くファイルを out/ に集める(ビルドコマンド: sh build.sh)
# / は紹介ページ(紹介/)、/app/ は本棚。/api/feedback は functions/(Cloudflare がビルドの外から読む)
set -e
o=${1:-out}
mkdir -p "$o/app/機能"
cp 紹介/* "$o/"
cp index.html news.html privacy.html feedback.html "$o/app/"
cp -r 機能/app "$o/app/機能/"
