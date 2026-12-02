#!/usr/bin/env bash
set -euo pipefail
release_dir=${1:?请指定 package-site.mjs 的输出目录}
export AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID:-${R2_ACCESS_KEY_ID:?缺少 R2_ACCESS_KEY_ID}}
export AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY:-${R2_SECRET_ACCESS_KEY:?缺少 R2_SECRET_ACCESS_KEY}}
export AWS_DEFAULT_REGION=auto AWS_REQUEST_CHECKSUM_CALCULATION=when_required
bucket=yunmengspace-forweb
endpoint=https://91e75af2af366e8346b661b99588c7bd.r2.cloudflarestorage.com
prefix=$(node -e 'const fs=require("node:fs"); console.log(JSON.parse(fs.readFileSync(process.argv[1])).prefix)' "$release_dir/manifest.json")
[[ "$prefix" =~ ^site/[a-f0-9]{24}$ ]]
aws --endpoint-url "$endpoint" s3 sync "$release_dir/assets/" "s3://$bucket/$prefix/" --size-only --cache-control "public, max-age=31536000, immutable" --only-show-errors
