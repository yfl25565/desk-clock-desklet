const CinnamonDesktop = imports.gi.CinnamonDesktop;
const GLib = imports.gi.GLib;
const Pango = imports.gi.Pango;
const St = imports.gi.St;
const Desklet = imports.ui.desklet;
const DeskletManager = imports.ui.deskletManager;
const Main = imports.ui.main;
const Settings = imports.ui.settings;

const PADDING = 14;
const GRID = 10;            // 組件寬高進位到這個的倍數，方便排版
const BORDER = "#383838";
const SMALL = "45%";        // 秒數和上午／下午相對於時間的大小
const DATE_RATIO = 0.3;     // 日期相對於時間的大小
const MEASURE = 100;        // 量文字寬高時用的字體大小
const WEEKDAYS = "一二三四五六日";
const WIDEST = ["2000", "12", "30", "3", "22", "00", "00"];     // 位數最多的時刻，用來決定字體大小

class DeskClock extends Desklet.Desklet {
    constructor(metadata, deskletId) {
        super(metadata, deskletId);
        this.settings = new Settings.DeskletSettings(this, metadata.uuid, deskletId);
        for (const [key, prop] of [["use-24h", "use24h"], ["show-seconds", "showSeconds"],
            ["date-style", "dateStyle"], ["width", "clockWidth"], ["height", "clockHeight"],
            ["time-color", "timeColor"], ["date-color", "dateColor"], ["opacity", "opacity"]])
            this.settings.bind(key, prop, () => this._apply());

        this.setHeader("桌面時鐘");
        this._time = new St.Label();
        this._date = new St.Label();
        const column = new St.BoxLayout({ vertical: true });
        for (const label of [this._time, this._date])
            column.add(label, { x_fill: false, x_align: St.Align.MIDDLE });
        this._box = new St.Bin({ child: column, x_align: St.Align.MIDDLE, y_align: St.Align.MIDDLE });
        this.setContent(this._box);
        this._menu.addSettingsAction("日期與時間設定", "calendar");

        // 系統的時鐘會處理睡眠喚醒、改時間和換時區
        this._clock = new CinnamonDesktop.WallClock();
        this._clockId = this._clock.connect("notify::clock", () => this._update());
    }

    on_desklet_added_to_desktop() {
        this._apply();
        // Cinnamon 重新載入後不會馬上接收點擊，要主動請它更新
        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            DeskletManager.mouseTrackEnabled = -1;
            DeskletManager.checkMouseTracking();
            return GLib.SOURCE_REMOVE;
        });
    }

    _apply() {
        if (!this._box.get_stage()) return;     // 還沒放上桌面，量不到文字大小
        const [width, height] = [this.clockWidth, this.clockHeight].map(n => Math.ceil(n / GRID) * GRID);
        this._box.style = `border-radius: 12px; border: 1px solid ${this.opacity > 0 ? BORDER : "transparent"};` +
            `background-color: rgba(25, 25, 25, ${this.opacity});`;
        this._box.set_size(width, height);
        this._date.visible = this.dateStyle !== "none";
        this._fit(width - 2 * PADDING, height - 2 * PADDING);
        // 這個格式只決定多久更新一次
        this._clock.set_format_string(this.showSeconds ? "%F %H:%M:%S" : "%F %H:%M");
        this._update();
    }

    // 用位數最多的內容算出放得下的最大字體，時間跳動時大小才不會變
    _fit(width, height) {
        const [timeWidth, timeHeight] = this._measure(this._time, this._timeMarkup(WIDEST));
        const [dateWidth, dateHeight] = this._date.visible
            ? this._measure(this._date, this._dateText(WIDEST)) : [0, 0];
        const time = Math.min(width / timeWidth, height / (timeHeight + DATE_RATIO * dateHeight));
        const date = dateWidth ? Math.min(time * DATE_RATIO, width / dateWidth) : time;
        this._setFonts(Math.max(1, Math.floor(time)), Math.max(1, Math.floor(date)));
    }

    // 字體 1 px 時的 [寬, 高]。直接用 Pango 量，因為 St.Label 會回報改內容之前的寬度
    _measure(label, markup) {
        const layout = label.clutter_text.create_pango_layout(null);
        const font = label.get_theme_node().get_font().copy();
        font.set_absolute_size(MEASURE * Pango.SCALE);
        layout.set_font_description(font);
        layout.set_markup(markup, -1);
        return layout.get_pixel_size().map(length => length / MEASURE);
    }

    _setFonts(time, date) {
        this._time.style = `font-size: ${time}px; color: ${this.timeColor};`;
        this._date.style = `font-size: ${date}px; color: ${this.dateColor};`;
    }

    _update() {
        this._show(this._clock.get_clock_for_format("%Y %m %d %u %H %M %S").split(" "));
    }

    _show(now) {
        this._time.clutter_text.set_markup(this._timeMarkup(now));
        this._date.set_text(this._dateText(now));
    }

    _timeMarkup([, , , , hour, minute, second]) {
        const small = text => `<span size="${SMALL}" foreground="${this._hex(this.dateColor)}">${text}</span>`;
        let time = `${hour}:${minute}`;
        if (!this.use24h) time = small(hour < 12 ? "上午 " : "下午 ") + `${hour % 12 || 12}:${minute}`;
        if (this.showSeconds) time += small(" " + second);
        // tnum 讓每個數字一樣寬，跳動時不會左右晃
        return `<span font_features="tnum">${time}</span>`;
    }

    _dateText([year, month, day, weekday]) {
        const name = WEEKDAYS[weekday - 1], monthDay = `${Number(month)}月${Number(day)}日 星期${name}`;
        return {
            short: monthDay,
            long: `${year}年${monthDay}`,
            slash: `${year}/${month}/${day}（${name}）`,
            iso: `${year}-${month}-${day}`,
        }[this.dateStyle] || "";
    }

    // 選色器給的是 rgb(…)，文字標記只認 #rrggbb
    _hex(color) {
        const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color);
        return rgb ? "#" + rgb.slice(1).map(n => Number(n).toString(16).padStart(2, "0")).join("") : color;
    }

    on_desklet_removed() {
        if (this._clockId) this._clock.disconnect(this._clockId);
        this._clockId = 0;
        // 重新載入時，新組件會比這裡先登記好設定；finalize 會把它一起刪掉，所以要放回去
        const registered = Main.settingsManager.uuids[this.metadata.uuid];
        const current = registered[this.settings.instanceId];
        this.settings.finalize();
        if (current !== this.settings) registered[this.settings.instanceId] = current;
    }
}

function main(metadata, deskletId) {
    return new DeskClock(metadata, deskletId);
}
