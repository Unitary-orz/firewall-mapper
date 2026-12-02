export const APP_VERSION = "2.1";

/** One change: a short verb label plus a one-sentence description. */
export type ChangeItem = { tag: string; text: string };

export type ChangelogEntry = {
  version: string;
  date: string;
  added: ChangeItem[];
  improved: ChangeItem[];
  fixed: ChangeItem[];
};

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "2.1",
    date: "2026-12-02",
    added: [
      { tag: "统计放行 / 拒绝", text: "访问关系每个分组和焦点标题显示 permit、deny 策略数量，为 0 时不显示。" },
    ],
    improved: [
      { tag: "突出拒绝路径", text: "命中策略全是 deny 的路径以红色样式标出，分组显示“拒绝路径 N”。" },
    ],
    fixed: [
      { tag: "补全宽泛路径", text: "按来源或目的查看时，包含 any、覆盖该对象的网段或范围的路径，不再漏掉实际可通的访问。" },
      { tag: "校准命中策略", text: "只计入完整包含所选来源 / 目的的策略，其他来源的策略不再误显示为命中。" },
    ],
  },
  {
    version: "2.0",
    date: "2026-11-30",
    added: [
      { tag: "识别源 NAT", text: "解析 SNAT，并在访问关系中展示出站源地址转换。" },
      { tag: "支持分享配置", text: "可设置 1 小时、1 天或 1 周有效期，并用随机密码保护。" },
      { tag: "重命名常用 IP", text: "给常用地址起别名，全站直接显示名称。" },
      { tag: "识别策略状态", text: "自动识别启用 / 禁用与过期状态，这类策略不参与有效访问关联。" },
      { tag: "筛选与搜索", text: "访问关系支持按来源或目的筛选并隐藏未关联策略的路径；策略支持按编号搜索，如“#274”“策略 274”。" },
      { tag: "导出访问关系", text: "按当前筛选一键导出 Excel，含路径、命中策略明细和导出说明。" },
      { tag: "适配手机查看", text: "全站适配手机，表格与访问路径都能正常阅读。" },
    ],
    improved: [
      { tag: "重构访问路径", text: "改为“来源 → NAT → 目的 → 服务 → 策略”五段式，并加字段头。" },
      { tag: "合并多端口", text: "一行显示并直接标出服务名称，点开可查看各端口对应策略。" },
      { tag: "精简摘要", text: "多条 NAT 只显示首条加“+N”，命中策略较多时弹层可滚动查看。" },
      { tag: "补齐悬浮预览", text: "对象、服务和策略在所有位置都能悬浮或点按预览。" },
      { tag: "统一显示选项", text: "已禁用项由“显示选项”控制，策略列表单独设置。" },
      { tag: "提升加载速度", text: "页面切换和加载明显变快。" },
    ],
    fixed: [
      { tag: "修正源 NAT", text: "服务不再被误显示为转换地址。" },
      { tag: "去掉重复路径", text: "“无 DNAT”路径不再和 NAT 路径重复显示。" },
      { tag: "关联内置服务", text: "如 https 现在能正确关联策略。" },
      { tag: "区分同名对象", text: "地址对象和服务对象不再显示错。" },
      { tag: "修复文字重叠", text: "服务组在访问关系中能正常悬浮查看，中等屏宽下访问路径文字不再重叠。" },
    ],
  },
];
