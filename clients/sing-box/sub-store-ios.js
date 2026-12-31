// 仅用于 iPhone 副本，放在节点生成和 DNS 注入之后，无需参数。
(() => {
  let config;
  try {
    config = JSON.parse($content ?? $files[0]);
  } catch {
    // 解析异常可能包含节点凭据或私有 DoH 路径。
    throw new Error("输入不是合法的 JSON 配置");
  }

  const { dns, route, inbounds, outbounds } = config ?? {};
  if (![dns?.servers, route?.rules, inbounds, outbounds].every(Array.isArray)) {
    throw new Error("缺少完整的 DNS、路由、入站或出站配置");
  }
  const groups = outbounds.filter(item => ["selector", "urltest"].includes(item.type));
  if (!groups.length || groups.some(group => !Array.isArray(group.outbounds) || !group.outbounds.length)) {
    throw new Error("存在未填充的节点分组，请检查生成脚本的分组匹配规则（xream 的 outbound 参数）");
  }
  if (dns.servers.some(server => server.tag === "dns_node" && !server.path)) {
    throw new Error("请先运行 sub-store-inject-dns-node.js 设置节点 DNS");
  }

  const direct = dns.servers.filter(server => server.tag === "dns_direct");
  if (direct.length !== 1) throw new Error("必须有且仅有一个 dns_direct");
  dns.servers[dns.servers.indexOf(direct[0])] = {
    tag: "dns_direct",
    type: "https",
    server: "223.5.5.5",
    path: "/dns-query",
    tls: { enabled: true, server_name: "dns.alidns.com" },
  };
  dns.cache_capacity = 4096;
  for (const group of groups) {
    if (group.type === "urltest") group.interval = "10m";
  }

  const tunnels = inbounds.filter(item => item.type === "tun" && item.tag === "tun-in");
  if (tunnels.length !== 1) throw new Error("必须有且仅有一个 tun-in TUN 入站");
  config.inbounds = tunnels;
  const [tun] = tunnels;
  delete tun.interface_name;
  delete tun.auto_redirect;
  delete tun.strict_route;
  delete route.auto_detect_interface;
  route.rules = route.rules.filter(rule =>
    rule.action !== "bypass" && !(rule.inbound === "mixed-in" && rule.action === "resolve")
  );

  // 仅放行原拒绝规则中的 STUN，保留 QUIC 和 853 端口限制。
  for (const rule of route.rules) {
    if (rule.action !== "reject" || rule.mode !== "or") continue;
    for (const condition of rule.rules) {
      const protocols = condition.protocol;
      if (Array.isArray(protocols) && protocols.includes("quic") && protocols.includes("stun")) {
        condition.protocol = protocols.filter(protocol => protocol !== "stun");
      }
    }
  }

  delete config.services;
  if (config.experimental) delete config.experimental.clash_api;
  $content = JSON.stringify(config, null, 2);
})();
