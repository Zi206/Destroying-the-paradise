# 晶塔坠击

离线安卓解压小游戏。长按连续砸碎晶片，遇到黑块时松手等它转开。圆环蓄满后小球会点燃，短时间内可以穿过黑块。

[下载安卓 APK](https://github.com/Zi206/Destroying-the-paradise/raw/refs/tags/v6.7.0/releases/v6.7.0/crystal-drop-v6.7.0.apk) · [版本和源码归档](https://github.com/Zi206/Destroying-the-paradise/releases)

支持安卓 8.0 及以上。应用使用系统 WebView 和本地资源，安装后可离线游玩。v6.7.0 是独立安装的重建版，包名为 `com.bubblebreak.playground.stack`。它和旧版解压小游戏分别保存进度。

## 下坠和关卡

- 下坠稳定后是每秒 12 层，塔每秒转 60°。穿过一层时，塔同步转过 5°。
- 八张开局关卡使用四种自制塔片，包括八面晶环、风筝、三翼和齿轮。晶片的缝隙、黑块的分区和各段的错位改变下坠路线。通关后继续生成新关卡。
- 松手时球会落到下一块塔片上弹跳。撞黑块后会立刻结束本次尝试，小球仍在同一块塔片上弹跳。
- 连击蓄满圆环约需两秒。点燃时显示火焰、闪光和震荡波，并在五秒后恢复普通状态。重试通过圆形转场返回本关。

## 构建

准备 JDK 17 或更高版本、Android SDK Platform 35、Build Tools 35.0.0、Bash 和 zip。

```sh
export ANDROID_HOME=/path/to/android-sdk
export STACK_KEYSTORE=/path/to/stack.p12
export STACK_KEY_ALIAS=stack
read -rs -p 'Signing password ' STACK_STORE_PASS
export STACK_STORE_PASS
./scripts/build-apk.sh
```

脚本将经过签名的 APK 和 SHA-256 校验文件输出到 `dist/`。仓库保存构建源码，签名材料独立保存。

## 验证

```sh
npm test
```

用 Playwright 和 Chromium 在手机尺寸下验证触屏、暂停、蓄力、重试、进度保存和 Canvas 渲染。

```sh
PLAYWRIGHT_MODULE=/path/to/node_modules/playwright CHROMIUM_PATH=/path/to/chromium node tests/browser.cjs
```
