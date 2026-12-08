import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import {
  createMap,
  createMarkerLayer,
  loadTencentMap,
  searchCommunityLocation,
} from "@/lib/houseMap";
import { trpc } from "@/providers/trpc";
import type { CommunitySummaryDto } from "@contracts/types";
import { useEffect, useMemo, useRef, useState } from "react";

const SCORE_LABELS = ["房龄", "通勤", "成本", "流动性", "医院", "商业", "物业性质", "学校"] as const;
type ScoreLabel = (typeof SCORE_LABELS)[number];
type TabKey = "overview" | "qa" | "listings" | "transactions" | "facilities" | "risks";

type Coordinate = { lon: number; lat: number };

function formatScore(value: number | null | undefined) {
  return typeof value === "number" ? value.toFixed(1).replace(/\.0$/, "") : "-";
}

function formatMoney(value: number | null | undefined, suffix = "万") {
  return typeof value === "number" ? `${value}${suffix}` : "-";
}

function scoreColor(value: number) {
  if (value >= 7) return "bg-emerald-500";
  if (value >= 5) return "bg-sky-500";
  if (value >= 3) return "bg-amber-500";
  return "bg-rose-500";
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
      <div className="font-medium text-slate-700">{title}</div>
      <div className="mt-1">{text}</div>
    </div>
  );
}

function ScoreBars({ community }: { community: CommunitySummaryDto }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {SCORE_LABELS.map((label: ScoreLabel) => {
        const value = community.scores[label];
        return (
          <div key={label}>
            <div className="mb-1 flex items-center justify-between text-xs text-slate-600">
              <span>{label}</span>
              <span className="font-medium text-slate-900">{formatScore(value)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200">
              <div className={`h-full rounded-full ${scoreColor(value)}`} style={{ width: `${value * 10}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Home() {
  const { user, logout } = useAuth();
  const mapData = trpc.map.data.useQuery();
  const communities = useMemo(() => mapData.data?.communities ?? [], [mapData.data]);
  const anchors = useMemo(() => mapData.data?.anchors ?? [], [mapData.data]);

  const [selectedRegion, setSelectedRegion] = useState<string>("全部");
  const [selectedCommunityId, setSelectedCommunityId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<TabKey>("overview");
  const [positions, setPositions] = useState<Record<number, Coordinate>>({});
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markerLayerRef = useRef<any>(null);

  const regions = useMemo(() => ["全部", ...Array.from(new Set(communities.map((item) => item.region)))], [communities]);

  const filteredCommunities = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return communities.filter((item) => {
      const regionMatched = selectedRegion === "全部" || item.region === selectedRegion;
      const keywordMatched = !keyword || `${item.name}${item.region}${item.optionLabel}`.toLowerCase().includes(keyword);
      return regionMatched && keywordMatched;
    });
  }, [communities, selectedRegion, search]);

  const selectedCommunity = useMemo(() => {
    if (selectedCommunityId) {
      return communities.find((item) => item.id === selectedCommunityId) ?? filteredCommunities[0] ?? null;
    }
    return filteredCommunities[0] ?? null;
  }, [communities, filteredCommunities, selectedCommunityId]);

  const detail = trpc.map.detail.useQuery(
    { id: selectedCommunity?.id ?? 0 },
    { enabled: Boolean(selectedCommunity) },
  );

  useEffect(() => {
    if (!communities.length) return;

    let cancelled = false;
    const resolveLocations = async () => {
      const nextPositions: Record<number, Coordinate> = {};
      const targets = communities.filter((item) => !item.isAggregate);
      await Promise.all(
        targets.map(async (item) => {
          try {
            const location = await searchCommunityLocation(item.name, item.region);
            if (!cancelled) nextPositions[item.id] = location;
          } catch {
            if (!cancelled && item.lon != null && item.lat != null) {
              nextPositions[item.id] = { lon: item.lon, lat: item.lat };
            }
          }
        }),
      );
      if (!cancelled) setPositions(nextPositions);
    };

    void resolveLocations();
    return () => {
      cancelled = true;
    };
  }, [communities]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    let cancelled = false;

    loadTencentMap()
      .then(() => {
        if (cancelled || !mapContainerRef.current || !window.TMap) return;
        mapRef.current = createMap(mapContainerRef.current, { lon: 120.17, lat: 30.25 }, 11);
        mapRef.current.on("click", () => {
          setSelectedCommunityId(null);
        });
        setMapReady(true);
      })
      .catch((error: Error) => setMapError(error.message));

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;

    if (markerLayerRef.current) {
      markerLayerRef.current.setMap(null);
      markerLayerRef.current = null;
    }

    const markers: any[] = [];
    const grouped = new Map<string, { count: number; lon: number; lat: number }>();

    for (const item of communities) {
      const position = positions[item.id];
      if (!position || item.isAggregate) continue;
      if (selectedRegion !== "全部" && item.region !== selectedRegion) continue;

      const current = grouped.get(item.region) ?? { count: 0, lon: 0, lat: 0 };
      current.count += 1;
      current.lon += position.lon;
      current.lat += position.lat;
      grouped.set(item.region, current);

      if (selectedRegion === item.region) {
        markers.push({
          id: `property-${item.id}`,
          styleId: "property",
          position: new window.TMap.LatLng(position.lat, position.lon),
          properties: { type: "property", id: item.id, label: item.name.slice(0, 2) },
          content: item.name.slice(0, 2),
        });
      }
    }

    if (selectedRegion === "全部") {
      for (const [region, center] of grouped) {
        markers.push({
          id: `region-${region}`,
          styleId: "region",
          position: new window.TMap.LatLng(center.lat / center.count, center.lon / center.count),
          content: `${region} · ${center.count}`,
          properties: { type: "region", region },
        });
      }
    }

    for (const anchor of anchors) {
      markers.push({
        id: `anchor-${anchor.key}`,
        styleId: "anchor",
        position: new window.TMap.LatLng(anchor.lat, anchor.lon),
        content: "锚",
        properties: { type: "anchor", name: anchor.name },
      });
    }

    const layer = createMarkerLayer(mapRef.current, markers);
    layer.on("click", (event: any) => {
      const properties = event?.geometry?.properties;
      if (properties?.type === "region") {
        setSelectedRegion(properties.region);
        setSelectedCommunityId(null);
      }
      if (properties?.type === "property") {
        setSelectedCommunityId(properties.id);
      }
    });
    markerLayerRef.current = layer;
  }, [anchors, communities, mapReady, positions, selectedRegion]);

  useEffect(() => {
    if (!selectedCommunity || !mapRef.current) return;
    const position = positions[selectedCommunity.id];
    if (position) {
      mapRef.current.panTo(new window.TMap.LatLng(position.lat, position.lon));
      if (selectedRegion === "全部") mapRef.current.setZoom(12);
    }
  }, [positions, selectedCommunity, selectedRegion]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="flex h-16 items-center justify-between border-b bg-white px-5">
        <div>
          <div className="text-lg font-bold">杭州购房决策地图</div>
          <div className="text-xs text-slate-500">37 个选项 · Excel 权威数据 · 后端数据库版</div>
        </div>
        <div className="flex items-center gap-3">
          {user?.name ? <Badge variant="secondary">{user.name}</Badge> : null}
          <Button variant="outline" size="sm" onClick={() => void logout()}>
            退出
          </Button>
        </div>
      </header>

      <main className="grid h-[calc(100vh-64px)] grid-cols-1 lg:grid-cols-[1fr_430px]">
        <section className="relative min-h-[520px] border-r bg-slate-200">
          <div ref={mapContainerRef} className="absolute inset-0" />

          <div className="absolute left-4 top-4 z-10 flex max-w-[calc(100%-2rem)] flex-wrap gap-2">
            {regions.map((region) => (
              <Button
                key={region}
                size="sm"
                variant={selectedRegion === region ? "default" : "secondary"}
                onClick={() => {
                  setSelectedRegion(region);
                  setSelectedCommunityId(null);
                }}
              >
                {region}
              </Button>
            ))}
          </div>

          <div className="absolute right-4 top-4 z-10 w-64">
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索小区 / 板块 / 标签" />
          </div>

          {mapError ? (
            <div className="absolute bottom-4 left-4 z-10 rounded-lg bg-white/95 p-3 text-sm text-rose-600 shadow">
              地图加载失败：{mapError}
            </div>
          ) : null}
        </section>

        <aside className="flex min-h-0 flex-col bg-white">
          <div className="border-b p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="text-sm text-slate-500">当前清单</div>
                <div className="text-xl font-bold">{selectedRegion === "全部" ? "全部板块" : selectedRegion}</div>
              </div>
              <Badge variant="outline">{filteredCommunities.length} 个</Badge>
            </div>
            <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
              {filteredCommunities.map((item) => (
                <button
                  key={item.id}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    selectedCommunity?.id === item.id ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                  onClick={() => setSelectedCommunityId(item.id)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-medium">{item.name}</div>
                    <div className="text-sm font-semibold text-blue-600">{formatScore(item.weightedScore)}</div>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {item.region}
                      {item.isAggregate ? " · 聚合项" : ""}
                    </span>
                    <span>问卷 {item.hasQuestionnaire ? "有" : "待补"}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {!selectedCommunity ? (
              <EmptyState title="暂无匹配小区" text="换个板块或关键词试试。" />
            ) : (
              <div className="space-y-4">
                <Card>
                  <CardContent className="space-y-4 pt-5">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="text-2xl font-bold">{selectedCommunity.name}</h2>
                          <div className="mt-1 text-sm text-slate-500">
                            {selectedCommunity.optionLabel} · 数据截至 {selectedCommunity.sourceDate}
                          </div>
                        </div>
                        <div className="rounded-2xl bg-blue-600 px-4 py-2 text-center text-white">
                          <div className="text-2xl font-bold">{formatScore(selectedCommunity.weightedScore)}</div>
                          <div className="text-xs">加权分</div>
                        </div>
                      </div>
                    </div>

                    <ScoreBars community={selectedCommunity} />

                    <div className="rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">
                      {selectedCommunity.advice}
                    </div>
                  </CardContent>
                </Card>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ["overview", "概览"],
                      ["qa", "问卷"],
                      ["listings", "挂牌"],
                      ["transactions", "成交"],
                      ["facilities", "配套"],
                      ["risks", "风险"],
                    ] as [TabKey, string][]
                  ).map(([key, label]) => (
                    <Button key={key} size="sm" variant={tab === key ? "default" : "outline"} onClick={() => setTab(key)}>
                      {label}
                    </Button>
                  ))}
                </div>

                {tab === "overview" ? (
                  <div className="space-y-3">
                    {detail.data?.commutes?.length ? (
                      <Card>
                        <CardContent className="pt-5">
                          <div className="mb-3 font-semibold">通勤实测</div>
                          <div className="space-y-2">
                            {detail.data.commutes.slice(0, 6).map((item: any) => (
                              <div key={item.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                                <div className="font-medium">{item.destinationName ?? "通勤点"}</div>
                                <div className="mt-1 text-slate-500">
                                  {item.mode ?? "-"} · 约 {item.durationMinutes ?? "-"} 分钟
                                  {item.departureTime ? ` · ${item.departureTime}` : ""}
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    ) : (
                      <EmptyState title="暂无通勤实测" text="后续从 commutes 表继续增强抽取。" />
                    )}
                  </div>
                ) : null}

                {tab === "qa" ? (
                  detail.data?.questionnaire?.length ? (
                    <div className="space-y-3">
                      {detail.data.questionnaire.map((item, index: number) => (
                        <Card key={`${selectedCommunity.id}-${index}`}>
                          <CardContent className="pt-5 text-sm leading-6">
                            <div className="font-semibold">{item.question}</div>
                            <div className="mt-2 whitespace-pre-wrap text-slate-600">{item.answer}</div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <EmptyState title="暂无问卷档案" text="该小区有评分但问卷待补。" />
                  )
                ) : null}

                {tab === "listings" ? (
                  detail.data?.listings?.length ? (
                    <div className="overflow-hidden rounded-xl border">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-50 text-left text-xs text-slate-500">
                          <tr>
                            <th className="p-2">面积</th>
                            <th className="p-2">挂牌</th>
                            <th className="p-2">单价</th>
                            <th className="p-2">天数</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.data.listings.map((item: any) => (
                            <tr key={item.id} className="border-t">
                              <td className="p-2">{formatMoney(item.areaSqm, "㎡")}</td>
                              <td className="p-2">{formatMoney(item.currentListingPriceWan)}</td>
                              <td className="p-2">{item.unitPriceYuan ? `${(item.unitPriceYuan / 10000).toFixed(2)}万/㎡` : "-"}</td>
                              <td className="p-2">{item.listingDays ?? "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyState title="暂无挂牌明细" text="当前抽取脚本没有从该小区问答中解析出可验收挂牌。" />
                  )
                ) : null}

                {tab === "transactions" ? (
                  detail.data?.transactions?.length ? (
                    <div className="overflow-hidden rounded-xl border">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-50 text-left text-xs text-slate-500">
                          <tr>
                            <th className="p-2">日期</th>
                            <th className="p-2">面积</th>
                            <th className="p-2">挂牌→成交</th>
                            <th className="p-2">挂牌时长</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.data.transactions.map((item: any) => (
                            <tr key={item.id} className="border-t align-top">
                              <td className="p-2">{item.dealDate ?? "-"}</td>
                              <td className="p-2">{formatMoney(item.areaSqm, "㎡")}</td>
                              <td className="p-2">
                                {formatMoney(item.initialListingPriceWan)} → {formatMoney(item.dealPriceWan)}
                                <div className="text-xs text-slate-500">
                                  成交 {item.dealUnitPriceYuan ? `${(item.dealUnitPriceYuan / 10000).toFixed(2)}万/㎡` : "-"}
                                </div>
                              </td>
                              <td className="p-2">{item.listingDurationMonths != null ? `${item.listingDurationMonths}个月` : item.listingCycleDays != null ? `${item.listingCycleDays}天` : "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyState title="暂无成交明细" text="该小区还没有可验收的逐笔成交记录。" />
                  )
                ) : null}

                {tab === "facilities" ? (
                  <div className="space-y-3">
                    {detail.data?.schools?.length ? (
                      <Card>
                        <CardContent className="pt-5">
                          <div className="mb-2 font-semibold">学校</div>
                          {detail.data.schools.map((item: any) => (
                            <div key={item.id} className="text-sm">
                              {item.schoolLevel} · {item.schoolName}
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    ) : null}
                    {detail.data?.facilities?.length ? (
                      <Card>
                        <CardContent className="pt-5">
                          <div className="mb-2 font-semibold">医疗 / 商业</div>
                          {detail.data.facilities.map((item: any) => (
                            <div key={item.id} className="text-sm text-slate-600">
                              {item.category} · {item.name} · {item.walkingMinutes ? `${item.walkingMinutes}分钟` : item.distanceMeters ? `${item.distanceMeters}米` : "-"}
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    ) : null}
                    {detail.data?.transportStations?.length ? (
                      <Card>
                        <CardContent className="pt-5">
                          <div className="mb-2 font-semibold">站点</div>
                          {detail.data.transportStations.map((item: any) => (
                            <div key={item.id} className="text-sm text-slate-600">
                              {item.stationName} · {item.walkingMinutes ? `${item.walkingMinutes}分钟` : item.distanceMeters ? `${item.distanceMeters}米` : "-"}
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    ) : null}
                    {!detail.data?.schools?.length && !detail.data?.facilities?.length && !detail.data?.transportStations?.length ? (
                      <EmptyState title="暂无配套明细" text="学校抽取规则还需要继续增强。" />
                    ) : null}
                  </div>
                ) : null}

                {tab === "risks" ? (
                  detail.data?.riskFlags?.length ? (
                    <div className="space-y-2">
                      {detail.data.riskFlags.map((item: any) => (
                        <div key={item.id} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
                          <div className="flex items-center justify-between">
                            <div className="font-medium text-amber-900">{item.riskType}</div>
                            <Badge variant={item.hasRisk ? "destructive" : "secondary"}>{item.hasRisk == null ? "待核" : item.hasRisk ? "有风险" : "未标注"}</Badge>
                          </div>
                          <div className="mt-2 whitespace-pre-wrap text-amber-800">{item.evidence}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState title="暂无风险记录" text="该小区没有解析出风险事实。" />
                  )
                ) : null}
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
