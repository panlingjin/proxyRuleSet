// Sub-Store 普通文件脚本：放在 sub-store-generate.js 之后。
// 在本脚本的参数编辑器中填写 { "dns_node_path": "/dns-query/真实key" }。
// 可选 node_dns：dns_node（默认）、dns_resolver、dns_direct。后两项不需要私有路径。
// 真实参数仅保存在自己的 Sub-Store 中；公开模板和脚本不包含密钥。
const args = typeof $arguments === "undefined" ? {} : $arguments;
if (!args || typeof args !== "object" || Array.isArray(args) ||
    Object.keys(args).some(key => key !== "dns_node_path" && key !== "node_dns")) {
  throw new Error("请在本注入脚本的参数编辑器中填写 dns_node_path 和可选的 node_dns");
}

const resolver = args.node_dns === undefined ? "dns_node" : args.node_dns;
if (!["dns_node", "dns_resolver", "dns_direct"].includes(resolver)) {
  throw new Error("node_dns 仅支持 dns_node、dns_resolver 或 dns_direct");
}

let config;
try {
  config = JSON.parse($content ?? $files[0]);
} catch {
  // 不转发解析错误，避免错误消息携带包含密钥的配置片段。
  throw new Error("输入不是合法的 JSON 配置");
}
if (!config || typeof config !== "object" || Array.isArray(config) ||
    !Array.isArray(config.dns?.servers)) {
  throw new Error("配置必须包含 dns.servers 数组");
}

const servers = config.dns.servers.filter(server => server?.tag === "dns_node");
if (servers.length !== 1 || servers[0].type !== "https") {
  throw new Error("配置中必须存在且仅存在一个 tag 为 dns_node 的 https DNS 服务器");
}

if (resolver === "dns_node") {
  const dnsNodePath = args.dns_node_path;
  if (typeof dnsNodePath !== "string" || !dnsNodePath.startsWith("/") ||
      dnsNodePath.startsWith("//") || /[\s#]/u.test(dnsNodePath) ||
      dnsNodePath === "/dns-query/xxx") {
    throw new Error("dns_node_path 必须是以 / 开头的真实 DoH 路径，不能包含空白或片段标识");
  }
  servers[0].path = dnsNodePath;
} else {
  if (config.dns.servers.filter(server => server?.tag === resolver).length !== 1) {
    throw new Error("所选 node_dns 对应的 DNS 服务器缺失或重复");
  }
  // 同步切换默认解析器、节点显式引用以及 nodecon.uk 等专用规则。
  function switchResolver(entry, key) {
    if (entry[key] === "dns_node") entry[key] = resolver;
    else if (entry[key]?.server === "dns_node") entry[key].server = resolver;
  }
  function switchRules(rules) {
    for (const rule of rules ?? []) {
      if (rule.server === "dns_node") rule.server = resolver;
      if (rule.rules) switchRules(rule.rules);
    }
  }
  if (config.route) switchResolver(config.route, "default_domain_resolver");
  for (const entry of [...(config.outbounds ?? []), ...(config.endpoints ?? []), ...config.dns.servers]) {
    switchResolver(entry, "domain_resolver");
  }
  switchRules(config.dns.rules);
  config.dns.servers = config.dns.servers.filter(server => server.tag !== "dns_node");
}
// 全部校验通过后才覆盖输出。
$content = JSON.stringify(config, null, 2);
