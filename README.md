# 桌面時鐘

Cinnamon 桌面上的簡單時鐘，文字會自動配合框的大小。

## 安裝

需要 Linux Mint 的 Cinnamon 桌面（在 Mint 22.3、Cinnamon 6.6、X11 上開發和使用）。

```bash
git clone https://github.com/yfl25565/desk-clock-desklet.git
cd desk-clock-desklet
./install.sh
```

更新時 `git pull` 後再執行一次 `./install.sh`，設定會保留。

移除（設定也會一起刪掉）：

```bash
./install.sh --remove
```

裝好後可以直接拖曳。在組件上按右鍵可以打開設定。

## 設定

24 小時制、顯示秒數、日期樣式、寬度、高度、時間顏色、日期和秒數顏色、背景不透明度。

可以同時放很多個：系統設定 → 桌面小程式，選「桌面時鐘」再加入一次。

## 授權

[MIT](LICENSE)
