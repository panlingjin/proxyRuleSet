const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = name => fs.readFileSync(path.join(__dirname, "..", "clients", "sing-box", name), "utf8");
const ios = new vm.Script(read("sub-store-ios.js"));
const secret = "/dns-query/test-only?token=fixture";

function injectDns(resolver = "dns_node") {
  const config = JSON.parse(read("config.json"));
  // 模拟 xream 已填充的分组，未匹配到地区节点时使用直连回退。
  for (const group of config.outbounds) {
    if (group.outbounds?.length === 0) {
      group.outbounds = ["香港自动", "香港手动", "手动切换", "GLOBAL"].includes(group.tag)
        ? ["香港测试", "香港端点"] : ["COMPATIBLE"];
    }
  }
  config.outbounds.push({ type: "direct", tag: "COMPATIBLE" },
    { type: "trojan", tag: "香港测试", server: "example.com", server_port: 443, password: "fixture" });
  config.endpoints.push({ type: "wireguard", tag: "香港端点" });
  const context = vm.createContext({
    $content: JSON.stringify(config),
    $arguments: { node_dns: resolver, dns_node_path: secret },
  });
  vm.runInContext(read("sub-store-inject-dns-node.js"), context);
  return context;
}

for (const resolver of ["dns_node", "dns_direct", "dns_resolver"]) {
  test(`DNS 注入和 iOS 适配保留 ${resolver}、节点与分流，重复适配结果一致`, () => {
    const context = injectDns(resolver);
    const before = JSON.parse(context.$content);
    assert.equal(before.inbounds.length, 2);
    assert.equal(before.services[0].listen_port, 9091);
    assert.equal(before.experimental.clash_api.external_controller, "0.0.0.0:9090");
    delete context.$arguments;
    ios.runInContext(context);
    const output = JSON.parse(context.$content);
    assert.deepEqual(output.inbounds, [{
      type: "tun", tag: "tun-in", address: before.inbounds[0].address, auto_route: true, dns_mode: "hijack",
    }]);
    assert.equal(output.services, undefined);
    assert.deepEqual(output.experimental, { cache_file: before.experimental.cache_file });
    assert.equal(output.route.auto_detect_interface, undefined);
    assert.equal(output.route.default_domain_resolver.server, resolver);
    assert.deepEqual(output.route.rule_set, before.route.rule_set);
    assert.deepEqual(output.http_clients, before.http_clients);
    const rules = before.route.rules.filter(rule => rule.action !== "bypass" && rule.inbound !== "mixed-in");
    const reject = rules.find(rule => rule.action === "reject");
    reject.rules.find(rule => rule.protocol).protocol = ["quic"];
    assert.deepEqual(output.route.rules, rules);
    assert.equal(output.dns.cache_capacity, 4096);
    assert.deepEqual(output.dns.rules, before.dns.rules);
    const other = dns => dns.servers.filter(server => server.tag !== "dns_direct");
    assert.deepEqual(other(output.dns), other(before.dns));
    assert.deepEqual(output.dns.servers.find(server => server.tag === "dns_direct"), {
      tag: "dns_direct", type: "https", server: "223.5.5.5", path: "/dns-query",
      tls: { enabled: true, server_name: "dns.alidns.com" },
    });
    assert.equal(context.$content.includes(secret), resolver === "dns_node");
    assert.deepEqual(output.outbounds, before.outbounds.map(item =>
      item.type === "urltest" ? { ...item, interval: "10m" } : item
    ));
    const repeated = { $content: null, $files: [context.$content] };
    ios.runInNewContext(repeated);
    assert.equal(repeated.$content, context.$content);
  });
}

test("拒绝未生成或不完整的配置，不覆盖输入、不泄露私有路径", () => {
  const { $content } = injectDns();
  const config = JSON.parse($content);
  const emptyPath = JSON.parse($content);
  emptyPath.dns.servers.find(server => server.tag === "dns_node").path = "";
  for (const input of [read("config.json"), `{"${secret}": broken}`, "null",
    JSON.stringify(emptyPath), JSON.stringify({ ...config, inbounds: [] }),
    JSON.stringify({ ...config, dns: { servers: [] } })]) {
    const context = { $content: input };
    assert.throws(() => ios.runInNewContext(context), error => !error.message.includes(secret));
    assert.equal(context.$content, input);
  }
});

test("未覆盖的空组提示检查 xream outbound 参数", () => {
  const config = JSON.parse(injectDns().$content);
  config.outbounds.find(group => group.tag === "香港自动").outbounds = [];
  const context = { $content: JSON.stringify(config) };
  assert.throws(() => ios.runInNewContext(context), /outbound/);
});
