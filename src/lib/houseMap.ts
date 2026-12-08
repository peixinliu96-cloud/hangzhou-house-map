export const TENCENT_MAP_KEY = "O4NBZ-3CWKX-BOT4R-2BKMV-GPBM2-FEBDF";

declare global {
  interface Window {
    TMap?: any;
  }
}

let mapScriptPromise: Promise<void> | null = null;

export function loadTencentMap(): Promise<void> {
  if (window.TMap) return Promise.resolve();
  if (mapScriptPromise) return mapScriptPromise;

  mapScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://map.qq.com/api/gljs?v=1.exp&key=${TENCENT_MAP_KEY}`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      mapScriptPromise = null;
      reject(new Error("腾讯地图脚本加载失败"));
    };
    document.head.appendChild(script);
  });

  return mapScriptPromise;
}

export function searchCommunityLocation(name: string, region: string): Promise<{ lon: number; lat: number }> {
  return new Promise((resolve, reject) => {
    const callbackName = `__house_map_search_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");
    const query = encodeURIComponent(`杭州市 ${region} ${name}`);
    const url = `https://apis.map.qq.com/ws/place/v1/search?keyword=${query}&boundary=region(${encodeURIComponent("杭州")},0)&page_size=1&page_index=1&key=${TENCENT_MAP_KEY}&output=jsonp&callback=${callbackName}`;

    const cleanup = () => {
      delete (window as unknown as Record<string, unknown>)[callbackName];
      script.remove();
    };

    (window as unknown as Record<string, unknown>)[callbackName] = (response: any) => {
      cleanup();
      const location = response?.data?.[0]?.location;
      if (response?.status === 0 && location?.lng && location?.lat) {
        resolve({ lon: Number(location.lng), lat: Number(location.lat) });
      } else {
        reject(new Error(response?.message || "未找到小区位置"));
      }
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("腾讯地图搜索接口请求失败"));
    };

    script.src = url;
    document.head.appendChild(script);

    window.setTimeout(() => {
      if ((window as unknown as Record<string, unknown>)[callbackName]) {
        cleanup();
        reject(new Error("腾讯地图搜索接口超时"));
      }
    }, 8000);
  });
}

export function createMap(container: HTMLElement, center: { lon: number; lat: number }, zoom: number) {
  return new window.TMap.Map(container, {
    center: new window.TMap.LatLng(center.lat, center.lon),
    zoom,
    viewMode: "3D",
  });
}

export function createMarkerLayer(map: any, markers: any[]) {
  const layer = new window.TMap.MultiMarker({
    map,
    styles: {
      region: new window.TMap.MarkerStyle({
        width: 96,
        height: 52,
        anchor: { x: 48, y: 26 },
        color: "#0f172a",
        backgroundColor: "rgba(255,255,255,0.94)",
        borderColor: "#2563eb",
        borderWidth: 1,
        fontSize: 14,
        textAlign: "center",
      }),
      property: new window.TMap.MarkerStyle({
        width: 18,
        height: 18,
        anchor: { x: 9, y: 9 },
        color: "#ffffff",
        backgroundColor: "#2563eb",
        borderColor: "#ffffff",
        borderWidth: 2,
        fontSize: 11,
      }),
      anchor: new window.TMap.MarkerStyle({
        width: 16,
        height: 16,
        anchor: { x: 8, y: 8 },
        color: "#ffffff",
        backgroundColor: "#f97316",
        borderColor: "#ffffff",
        borderWidth: 2,
        fontSize: 10,
      }),
    },
    geometries: markers,
  });
  return layer;
}
