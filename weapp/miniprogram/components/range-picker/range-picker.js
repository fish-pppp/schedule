// 时间段选择：全天开关 + 开始日期/时间 + 结束日期/时间。
// 传入 value（见 utils/view.js 的 pickerValue/defaultPicker），改动时触发 change 事件，detail 是新的 value。
const time = require("../../lib/time.js");

function labels(state) {
  return {
    startDayLabel: time.formatDay(state.startDay),
    endDayLabel: time.formatDay(state.endDay),
  };
}

Component({
  options: { addGlobalClass: true },
  properties: {
    value: { type: Object, value: null },
  },
  data: {
    allDay: false,
    startDay: "",
    endDay: "",
    startTime: "14:00",
    endTime: "16:00",
    startDayLabel: "",
    endDayLabel: "",
  },
  observers: {
    value(value) {
      if (!value || !value.startDay) return;
      const state = {
        allDay: Boolean(value.allDay),
        startDay: value.startDay,
        endDay: value.endDay || value.startDay,
        startTime: value.startTime || "14:00",
        endTime: value.endTime || "16:00",
      };
      this.setData(Object.assign(state, labels(state)));
    },
  },
  methods: {
    update(patch) {
      const state = {
        allDay: this.data.allDay,
        startDay: this.data.startDay,
        endDay: this.data.endDay,
        startTime: this.data.startTime,
        endTime: this.data.endTime,
      };
      Object.assign(state, patch);
      if (state.endDay < state.startDay) state.endDay = state.startDay;
      this.setData(Object.assign({}, state, labels(state)));
      this.triggerEvent("change", state);
    },
    onAllDay(event) {
      this.update({ allDay: event.detail.value });
    },
    onStartDay(event) {
      this.update({ startDay: event.detail.value });
    },
    onEndDay(event) {
      this.update({ endDay: event.detail.value });
    },
    onStartTime(event) {
      this.update({ startTime: event.detail.value });
    },
    onEndTime(event) {
      this.update({ endTime: event.detail.value });
    },
  },
});
