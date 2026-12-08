#!/usr/bin/env python3
"""Normalize questionnaire answers into structured data.

The raw question/answer pairs are retained for audit. This script extracts every
recurring fact that can be represented by dedicated fields/tables. Records keep
sourceQuestion/sourceAnswer so uncertain extractions can be reviewed manually.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "db" / "source-data.json"
OUTPUT = ROOT / "db" / "normalized-data.json"

CN_NUM = {"一": 1, "两": 2, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6}


def clean(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def to_date(text: str | None) -> str | None:
    if not text:
        return None
    m = re.search(r"(20\d{2}|19\d{2})[-.年](\d{1,2})[-.月](\d{1,2})", text)
    if not m:
        return None
    return f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"


def wan_to_yuan(value: float | None) -> int | None:
    return int(round(value * 10000)) if value is not None else None


def split_clauses(text: str) -> list[str]:
    parts = re.split(r"[；;]|(?<=套)，(?=\s*(?:\d{4}|[①②③④⑤⑥⑦⑧⑨⑩]|\d+(?:\.\d+)?㎡))", text)
    return [clean(p) for p in parts if clean(p)]


def base_record(community: str, question: str, answer: str, status: str = "extracted") -> dict:
    return {
        "communityName": community,
        "sourceQuestion": clean(question),
        "sourceAnswer": clean(answer),
        "extractionStatus": status,
        "needsReview": status != "extracted",
    }


def pick_fields(fields: dict, allowed: set[str]) -> dict:
    return {key: value for key, value in fields.items() if key in allowed}


def parse_basic(answer: str) -> dict:
    out: dict = {}
    year = re.search(r"(?:于)?(19\d{2}|20\d{2})年(?:建成|交付|竣工)", answer)
    if not year:
        year = re.search(r"(?:建成|交付|竣工)(?:于)?(19\d{2}|20\d{2})年", answer)
    if year:
        out["builtYear"] = int(year.group(1))
    units = re.search(r"(?:总户数|共)(\d+)户", answer)
    if units:
        out["totalUnits"] = int(units.group(1))
    buildings = re.search(r"(?:楼栋数|共)(\d+)(?:栋|幢)", answer)
    if buildings:
        out["totalBuildings"] = int(buildings.group(1))
    plot = re.search(r"容积率(?:约|字段显示|为)?\s*([0-9.]+)", answer)
    if plot:
        out["plotRatio"] = float(plot.group(1))
    green = re.search(r"绿化率(?:约|为)?\s*([0-9.]+)%", answer)
    if green:
        out["greenRatio"] = float(green.group(1)) / 100
    fee = re.search(r"物业费(?:为|约)?\s*([0-9.]+)元", answer)
    if fee:
        out["propertyFeeYuanPerSqmMonth"] = float(fee.group(1))
    if "出让" in answer and "划拨" not in answer:
        out["landNature"] = "出让"
    if "划拨" in answer and "出让" not in answer:
        out["landNature"] = "划拨"
    if "普通住宅" in answer:
        out["houseUsage"] = "普通住宅"
    if "非纯商品房" in answer:
        out["pureCommercial"] = False
    elif re.search(r"纯商品房|均为商品房", answer):
        out["pureCommercial"] = True
    if "回迁" in answer or "安置" in answer:
        out["resettlementRelated"] = True
    if "框架" in answer:
        out["structureType"] = "框架"
    if "砖混" in answer:
        out["structureType"] = "砖混"
    if "人车分流" in answer:
        out["pedestrianVehicleSeparated"] = True
    return out


def parse_listing_clause(community: str, question: str, answer: str, clause: str, idx: int) -> dict | None:
    m = re.search(r"(?:(\d+)(?:号|号楼|幢))?\s*(\d+(?:\.\d+)?)㎡(?:(\d+)室(?:(\d+)厅)?|([一两二三四五六])居)?[^0-9]{0,12}(\d+(?:\.\d+)?)万", clause)
    if not m:
        return None
    rec = base_record(community, question, answer)
    rec.update(
        {
            "sourceListingKey": f"{community}-{idx}-{m.group(2)}sqm",
            "buildingNo": m.group(1),
            "areaSqm": float(m.group(2)),
            "roomCount": int(m.group(3)) if m.group(3) else CN_NUM.get(m.group(5) or ""),
            "hallCount": int(m.group(4)) if m.group(4) else None,
            "currentListingPriceWan": float(m.group(6)),
        }
    )
    unit = re.search(r"([0-9.]+)万/㎡", clause)
    if unit:
        rec["unitPriceYuan"] = wan_to_yuan(float(unit.group(1)))
    floor = re.search(r"(高|中|低)楼层", clause)
    if floor:
        rec["floorLevel"] = floor.group(1)
    total_floor = re.search(r"/\s*(\d+)层", clause)
    if total_floor:
        rec["totalFloors"] = int(total_floor.group(1))
    if "有电梯" in clause:
        rec["hasElevator"] = True
    if "无电梯" in clause:
        rec["hasElevator"] = False
    decoration = re.search(r"(精装|简装|毛坯)", clause)
    if decoration:
        rec["decoration"] = decoration.group(1)
    listed_date = re.search(r"((?:19|20)\d{2}[-.年]\d{1,2}[-.月]\d{1,2})日?挂牌", clause)
    if listed_date:
        rec["listedDate"] = to_date(listed_date.group(1))
    days = re.search(r"挂牌(\d+)天", clause)
    if days:
        rec["listingDays"] = int(days.group(1))
    views = re.search(r"近30天带看(\d+)次", clause)
    if views:
        rec["views30d"] = int(views.group(1))
    tax = re.search(r"(满五唯一|满五不唯一|满五|满二唯一|满二不唯一|满二|未满二|不满二)", clause)
    if tax:
        rec["taxStatus"] = tax.group(1)
        rec["isOnlyHome"] = "唯一" in tax.group(1) if "唯一" in tax.group(1) else None
    space = re.search(r"谈价空间(\d+(?:\.\d+)?)万", clause)
    if space:
        rec["negotiableWan"] = float(space.group(1))
    rec["isRoadFacing"] = True if "临街" in clause else (False if "不临街" in clause else None)
    rec["isCentral"] = True if "小区中央" in clause else None
    rec["note"] = clause
    return rec


def parse_transaction_clause(community: str, question: str, answer: str, clause: str, idx: int) -> dict | None:
    m = re.search(r"((?:19|20)\d{2}[-.年]\d{1,2}[-.月]\d{1,2})\s*(\d+(?:\.\d+)?)㎡(?:([一两二三四五六])居|(\d+)室(?:(\d+)厅)?)?", clause)
    if not m:
        return None
    rec = base_record(community, question, answer)
    rec.update(
        {
            "sourceTransactionKey": f"{community}-{idx}-{m.group(1)}",
            "dealDate": to_date(m.group(1)),
            "areaSqm": float(m.group(2)),
            "roomCount": CN_NUM.get(m.group(3) or "") or (int(m.group(4)) if m.group(4) else None),
            "hallCount": int(m.group(5)) if m.group(5) else None,
        }
    )
    floor = re.search(r"(高|中|低)楼层", clause)
    if floor:
        rec["floorLevel"] = floor.group(1)
    total_floor = re.search(r"/\s*(\d+)层", clause)
    if total_floor:
        rec["totalFloors"] = int(total_floor.group(1))
    if "有电梯" in clause:
        rec["hasElevator"] = True
    if "无电梯" in clause:
        rec["hasElevator"] = False
    decoration = re.search(r"(精装|简装|毛坯)", clause)
    if decoration:
        rec["decoration"] = decoration.group(1)
    pair = re.search(r"挂牌(\d+(?:\.\d+)?)万\s*[→\-—]\s*成交(\d+(?:\.\d+)?)万", clause)
    if pair:
        rec["initialListingPriceWan"] = float(pair.group(1))
        rec["dealPriceWan"] = float(pair.group(2))
    else:
        deal = re.search(r"成交价?\s*(\d+(?:\.\d+)?)万", clause)
        if deal:
            rec["dealPriceWan"] = float(deal.group(1))
    if rec.get("dealPriceWan") and rec.get("areaSqm"):
        rec["dealUnitPriceYuan"] = int(round(rec["dealPriceWan"] * 10000 / rec["areaSqm"]))
    if rec.get("initialListingPriceWan") and rec.get("areaSqm"):
        rec["listingUnitPriceYuan"] = int(round(rec["initialListingPriceWan"] * 10000 / rec["areaSqm"]))
    duration_months = re.search(r"挂牌(\d+(?:\.\d+)?)个月", clause)
    if duration_months:
        rec["listingDurationMonths"] = float(duration_months.group(1))
    cycle = re.search(r"(?:周期|挂牌)(\d+)天", clause)
    if cycle:
        rec["listingCycleDays"] = int(cycle.group(1))
    if rec.get("initialListingPriceWan") and rec.get("dealPriceWan"):
        rec["discountWan"] = round(rec["initialListingPriceWan"] - rec["dealPriceWan"], 4)
        rec["discountRate"] = round(rec["discountWan"] / rec["initialListingPriceWan"], 6)
    rec["note"] = clause
    return rec


def parse_rental_clause(community: str, question: str, answer: str, clause: str) -> dict | None:
    m = re.search(r"(?:约)?(\d+(?:\.\d+)?)㎡([^，,；。]*?)(\d+(?:\.\d+)?)元/月", clause)
    if not m:
        return None
    rec = base_record(community, question, answer)
    rec["areaSqm"] = float(m.group(1))
    rec["layout"] = clean(m.group(2))
    rec["monthlyRentYuan"] = float(m.group(3))
    rec["rentType"] = "合租" if "合租" in clause or "单间" in clause else ("整租" if "整租" in clause else None)
    rec["note"] = clause
    return rec


def parse_schools(community: str, question: str, answer: str) -> list[dict]:
    records = []
    patterns = [
        ("小学", r"小学对口|小学为|招生范围显示小学为|对口小学"),
        ("初中", r"对口初中|初中为|中学对口|对口中学"),
        ("九年一贯制", r"九年一贯制"),
    ]
    for level, pattern in patterns:
        for m in re.finditer(pattern + r"[:：]?([^，,。；（]+)", answer):
            name = clean(m.group(1))
            if not name or "待核" in name:
                continue
            rec = base_record(community, question, answer)
            rec["schoolLevel"] = level
            rec["schoolName"] = re.sub(r"^(杭州市|杭州)", "", name)
            rec["isPublic"] = True if "公办" in answer else None
            addr = re.search(r"学校地址([^，,；。]+)", answer)
            if addr:
                rec["address"] = addr.group(1)
            dist = re.search(r"(?:步行|距离|距)\D{0,8}(\d+(?:\.\d+)?)(?:米|m)", answer)
            if dist:
                rec["distanceMeters"] = int(float(dist.group(1)))
            walk = re.search(r"步行约(\d+)分钟", answer)
            if walk:
                rec["walkingMinutes"] = int(walk.group(1))
            rec["certainty"] = "低" if "待核" in answer or "以当年" in answer else "中"
            rec["note"] = answer
            records.append(rec)
    return records


def parse_facilities(community: str, question: str, answer: str, category: str) -> list[dict]:
    records = []
    if "待核" in answer and not re.search(r"约\d+|\d+米|\d+分钟", answer):
        return records
    for clause in split_clauses(answer):
        dist = re.search(r"(?:约)?(\d+(?:\.\d+)?)(米|m)\b", clause)
        walk = re.search(r"步行约(\d+)分钟", clause)
        drive = re.search(r"(?:自驾|车程)约?(\d+)分钟", clause)
        if not (dist or walk or drive):
            continue
        name_part = re.split(r"约|步行|自驾|车程|距|距离", clause)[0]
        name = clean(re.sub(r"^(医疗可核到|商业有|最近医院口径显示为|最近医院为|医疗为|商业为)", "", name_part))
        if not name or len(name) < 2:
            continue
        rec = base_record(community, question, answer)
        rec["name"] = name.strip("，,：:；;")
        rec["category"] = category
        rec["distanceMeters"] = int(float(dist.group(1))) if dist else None
        rec["walkingMinutes"] = int(walk.group(1)) if walk else None
        rec["driveMinutes"] = int(drive.group(1)) if drive else None
        rec["note"] = clause
        records.append(rec)
    return records


def parse_buildings(community: str, question: str, answer: str) -> list[dict]:
    records: list[dict] = []
    if "待核" in answer:
        return records
    for m in re.finditer(r"(\d+)(?:号|号楼|幢)?", answer):
        no = m.group(1)
        start = max(0, m.start() - 12)
        end = min(len(answer), m.end() + 24)
        context = answer[start:end]
        if not re.search(r"栋|幢|号|楼", context):
            continue
        rec = next((r for r in records if r.get("buildingNo") == no), None)
        if not rec:
            rec = base_record(community, question, answer)
            rec["buildingNo"] = no
            records.append(rec)
        if "临路" in context or "临街" in context:
            rec["isRoadFacing"] = "不" not in context
        if "中央" in context:
            rec["isCentral"] = True
        if "楼王" in context or "高品质" in context:
            rec["isQualityBuilding"] = True
        if "有电梯" in context:
            rec["hasElevator"] = True
        if "无电梯" in context:
            rec["hasElevator"] = False
        if "挡光" in context:
            rec["sunlightRisk"] = "不" not in context
        if "回迁" in context or "安置" in context:
            rec["ownershipType"] = "回迁/安置"
        elif "商品房" in context:
            rec["ownershipType"] = "商品房"
    return records


def parse_transport(community: str, question: str, answer: str) -> list[dict]:
    records = []
    station_names = set(re.findall(r"([\u4e00-\u9fa5A-Za-z0-9]+(?:地铁站|站))", question + " " + answer))
    for station in station_names:
        if station in {"地铁站", "车站", "站"}:
            continue
        context_match = re.search(re.escape(station) + r"[^；。]*", answer)
        context = context_match.group(0) if context_match else answer
        walk = re.search(r"步行约(\d+)分钟", context)
        dist = re.search(r"(\d+(?:\.\d+)?)(?:米|m)", context)
        if not (walk or dist):
            continue
        rec = base_record(community, question, answer)
        rec["stationName"] = station
        line = re.search(station + r"([0-9A-Za-z]+号线)", question + answer)
        rec["lineName"] = line.group(1) if line else None
        rec["distanceMeters"] = int(float(dist.group(1))) if dist else None
        rec["walkingMinutes"] = int(walk.group(1)) if walk else None
        rec["note"] = context
        records.append(rec)
    return records


def parse_commutes(community: str, question: str, answer: str) -> list[dict]:
    records = []
    for clause in split_clauses(answer):
        duration = re.search(r"(?:最快约|约|实测|)(\d+)分钟", clause)
        if not duration:
            continue
        mode = re.search(r"(自驾|地铁|公交|骑行|步行|公共交通)", clause)
        destination = None
        dm = re.search(r"到([^，,；。]+?)(?:最快|实际|约|，|,|$)", clause)
        if dm:
            destination = clean(dm.group(1))
        origin = community if destination else None
        rec = base_record(community, question, answer)
        rec["originName"] = origin
        rec["originType"] = "小区" if origin else None
        rec["destinationName"] = destination
        rec["destinationType"] = "通勤点" if destination else None
        rec["departureTime"] = re.search(r"([67]:\d{2}|8:\d{2}|9:\d{2}|早高峰)", clause).group(1) if re.search(r"([67]:\d{2}|8:\d{2}|9:\d{2}|早高峰)", clause) else None
        rec["mode"] = mode.group(1) if mode else None
        rec["durationMinutes"] = int(duration.group(1))
        rec["isPeak"] = "早高峰" in clause or "高峰" in clause
        rec["route"] = clause
        records.append(rec)
    return records


def add_unique(table: list[dict], rec: dict | None) -> None:
    if rec:
        table.append(rec)


def main() -> None:
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    out: dict[str, list[dict]] = {
        "communityStaticFacts": [],
        "communityPhases": [],
        "communityBuildings": [],
        "propertyServices": [],
        "legalFinancing": [],
        "marketMetrics": [],
        "listings": [],
        "listingPriceChanges": [],
        "transactions": [],
        "rentals": [],
        "schools": [],
        "facilities": [],
        "transportStations": [],
        "commutes": [],
        "supplyForecasts": [],
        "competitors": [],
        "riskFlags": [],
        "ownerReviews": [],
        "aiConclusions": [],
        "unresolvedFacts": [],
    }

    for community, rows in data["questionnaires"].items():
        for row in rows:
            q = clean(row["question"])
            a = clean(row["answer"])
            if not q or not a:
                continue

            if "建成" in q or "物业费" in q or "总户数" in q or "容积率" in q:
                fields = parse_basic(a)
                if fields:
                    rec = base_record(community, q, a)
                    rec.update(fields)
                    out["communityStaticFacts"].append(rec)
                if "分期" in q:
                    for m in re.finditer(r"(\d+)期[^。；;]*?(19\d{2}|20\d{2})年", a):
                        rec = base_record(community, q, a)
                        rec["phaseNumber"] = int(m.group(1))
                        rec["completedYear"] = int(m.group(2))
                        out["communityPhases"].append(rec)

            if "土地" in q or "用途" in q or "商品房" in q or "回迁" in q or "限售" in q or "银行" in q or "中介费" in q or "满二" in q or "满五" in q or "包税" in q:
                fields = pick_fields(parse_basic(a), {"landNature", "houseUsage", "pureCommercial", "resettlementRelated", "structureType"})
                rec = base_record(community, q, a)
                rec.update(fields)
                for key, pattern in {
                    "fullFiveOnlyCount": r"满五唯一(\d+)套",
                    "fullFiveNotOnlyCount": r"满五不唯一(\d+)套",
                    "fullTwoOnlyCount": r"满二唯一(\d+)套",
                    "fullTwoNotOnlyCount": r"(?:满二不唯一|满两年不唯一)(\d+)套",
                    "underTwoCount": r"(?:未满二|不满二)(\d+)套",
                }.items():
                    m = re.search(pattern, a)
                    if m:
                        rec[key] = int(m.group(1))
                if "限售已过" in a:
                    rec["saleRestrictionPassed"] = True
                elif "限售" in a and "待核" in a:
                    rec["saleRestrictionPassed"] = None
                if "中介费" in q:
                    fee = re.search(r"([0-9.]+)%\s*[–-]\s*([0-9.]+)%", a)
                    if fee:
                        rec["agencyFeeMinPercent"] = float(fee.group(1))
                        rec["agencyFeeMaxPercent"] = float(fee.group(2))
                if rec.keys() - base_record(community, q, a).keys():
                    out["legalFinancing"].append(rec)

            if "物业" in q and ("物业费" in q or "服务" in q or "投诉" in q):
                fields = pick_fields(parse_basic(a), {"propertyFeeYuanPerSqmMonth", "pedestrianVehicleSeparated"})
                rec = base_record(community, q, a)
                rec.update(fields)
                if "投诉" in q:
                    rec["complaintSummary"] = a
                out["propertyServices"].append(rec)

            if "车位" in q:
                rec = base_record(community, q, a)
                parking = re.search(r"(?:共|车位)(\d+)个", a)
                ratio = re.search(r"配比(?:字段显示|约)?\s*1:([0-9.]+)", a)
                rent = re.search(r"(?:月租|租车位费)(?:约)?(\d+)元/月", a)
                if parking:
                    rec["parkingTotal"] = int(parking.group(1))
                if ratio:
                    rec["parkingRatio"] = float(ratio.group(1))
                if rent:
                    rec["parkingMonthlyRentYuan"] = int(rent.group(1))
                if "紧张" in a:
                    rec["parkingTension"] = "紧张" if "不紧张" not in a else "不紧张"
                out["propertyServices"].append(rec)

            if "在售" in q or "挂牌均价" in q or "成交均价" in q or "带看" in q or "挂牌时长" in q or "新增挂牌" in q or "砍价" in a or "砍幅" in q:
                rec = base_record(community, q, a)
                m = re.search(r"在售(\d+)套", a)
                if m:
                    rec["listingCount"] = int(m.group(1))
                m = re.search(r"近3个月.*?成交(\d+)套", a)
                if m:
                    rec["recent3MonthDealCount"] = int(m.group(1))
                m = re.search(r"近6个月.*?成交(\d+)套", a)
                if m:
                    rec["recent6MonthDealCount"] = int(m.group(1))
                m = re.search(r"挂牌均价(?:约|为)?\s*([0-9.]+)万/㎡", a)
                if m:
                    rec["listingAvgUnitPriceYuan"] = wan_to_yuan(float(m.group(1)))
                m = re.search(r"成交均价(?:约|为)?\s*([0-9.]+)万/㎡", a)
                if m:
                    rec["dealAvgUnitPriceYuan"] = wan_to_yuan(float(m.group(1)))
                m = re.search(r"价差约?([0-9.]+)万?元?/㎡", a)
                if m:
                    value = float(m.group(1))
                    rec["listingDealSpreadYuan"] = int(value * 10000) if value < 10 else int(value)
                m = re.search(r"90天内(\d+)套", a)
                if m:
                    rec["listingsUnder90Days"] = int(m.group(1))
                m = re.search(r"90天以上(\d+)套", a)
                if m:
                    rec["listingsOver90Days"] = int(m.group(1))
                m = re.search(r"近30天新挂牌(\d+)套", a)
                if m:
                    rec["newListings30d"] = int(m.group(1))
                m = re.search(r"(?:合计带看|带看量口径为|看房量口径为|带看)(\d+)次", a)
                if m and "小区" in q or (m and "口径" in a):
                    rec["showings30d"] = int(m.group(1))
                m = re.search(r"平均约?([0-9.]+)%", a)
                if m and "砍" in q + a:
                    rec["avgDiscountRate"] = float(m.group(1)) / 100
                if "同比" in a or "环比" in a or "挂牌均价" in a or "成交均价" in a:
                    out["marketMetrics"].append(rec)

            if "在售逐套" in q or ("在售" in q and re.search(r"\d+(?:\.\d+)?㎡[^。]*\d+万", a)):
                for idx, clause in enumerate(split_clauses(a), 1):
                    add_unique(out["listings"], parse_listing_clause(community, q, a, clause, idx))

            if "降价史" in q or "价格变动史" in q:
                for m in re.finditer(r"从(\d+(?:\.\d+)?)万降至(\d+(?:\.\d+)?)万", a):
                    rec = base_record(community, q, a)
                    context = a[max(0, m.start() - 80):m.end() + 40]
                    area = re.search(r"(\d+(?:\.\d+)?)㎡", context)
                    building = re.search(r"(\d+)(?:号|号楼|幢)", context)
                    rec["areaSqm"] = float(area.group(1)) if area else None
                    rec["buildingNo"] = building.group(1) if building else None
                    rec["oldPriceWan"] = float(m.group(1))
                    rec["newPriceWan"] = float(m.group(2))
                    rec["cumulativeDropWan"] = round(rec["oldPriceWan"] - rec["newPriceWan"], 4)
                    rec["note"] = context
                    out["listingPriceChanges"].append(rec)

            if "成交逐条" in q or "成交明细" in q or ("成交" in q and re.search(r"20\d{2}[-.年]\d{1,2}[-.月]\d{1,2}.*㎡", a)):
                for idx, clause in enumerate(split_clauses(a), 1):
                    add_unique(out["transactions"], parse_transaction_clause(community, q, a, clause, idx))

            if "逐月成交" in q:
                for m in re.finditer(r"(\d{1,2})月(\d+)套(?:\s*([0-9.]+)万/㎡)?", a):
                    rec = base_record(community, q, a)
                    rec["month"] = int(m.group(1))
                    rec["dealCount"] = int(m.group(2))
                    rec["dealAvgUnitPriceYuan"] = wan_to_yuan(float(m.group(3))) if m.group(3) else None
                    out["marketMetrics"].append(rec)

            if "租金" in q:
                for clause in split_clauses(a):
                    add_unique(out["rentals"], parse_rental_clause(community, q, a, clause))

            if "对口学校" in q or "学校" in q:
                out["schools"].extend(parse_schools(community, q, a))

            if "医院" in q:
                out["facilities"].extend(parse_facilities(community, q, a, "医疗"))

            if "商业" in q or "买菜" in q:
                out["facilities"].extend(parse_facilities(community, q, a, "商业"))

            if "站" in q or "地铁" in q:
                out["transportStations"].extend(parse_transport(community, q, a))

            if "通勤" in q or "到江陵路" in q or "早高峰" in q:
                out["commutes"].extend(parse_commutes(community, q, a))

            if "新增供给" in q or "土拍" in q:
                rec = base_record(community, q, a, "unresolved" if "待核" in a else "extracted")
                rec["expectedSupplyText"] = a
                out["supplyForecasts"].append(rec)

            if "对手小区" in q or "同预算" in q:
                rec = base_record(community, q, a, "unresolved" if "待核" in a else "extracted")
                rec["competitorText"] = a
                out["competitors"].append(rec)

            if "凶宅" in q or "查封" in q or "危房" in q or "投诉" in q or "维修" in q or "挡光" in q or "临路" in q or "旧改" in q or "棚改" in q or "加装电梯" in q:
                risk_types = {
                    "凶宅": "凶宅", "查封": "查封", "危房": "危房", "投诉": "物业投诉", "维修": "维修史",
                    "挡光": "挡光", "临路": "临路", "旧改": "旧改", "棚改": "棚改", "加装电梯": "加装电梯",
                }
                for key, risk_type in risk_types.items():
                    if key in q or key in a:
                        rec = base_record(community, q, a, "unresolved" if "待核" in a else "extracted")
                        rec["riskType"] = risk_type
                        rec["hasRisk"] = None if "待核" in a else (not ("未标注" in a or "无" in a[:20] or "不实" in a))
                        rec["evidence"] = a
                        out["riskFlags"].append(rec)
                out["communityBuildings"].extend(parse_buildings(community, q, a))

            if "业主评价" in q or "评价" in q:
                if "待核" not in a:
                    rec = base_record(community, q, a)
                    rec["reviewText"] = a
                    rec["sentiment"] = "正向" if re.search(r"满意|较好|不错|方便", a) else None
                    out["ownerReviews"].append(rec)

            if "综合判断" in q or "综合提示" in q or "AI主动结论" in q:
                rec = base_record(community, q, a)
                rec["content"] = a
                rec["model"] = "Excel AI 答复"
                rec["generatedAt"] = data.get("sourceDate")
                out["aiConclusions"].append(rec)

            # Keep fieldable-but-unresolved answers visible for later manual extraction.
            if any(keyword in q for keyword in ["业主结构", "楼层价差", "装修差", "同户型价差", "银行", "中介费", "未来", "供给", "投诉", "维修", "旧改", "棚改", "加装", "借", "学区", "用途", "权属", "性质"]) and ("待核" in a or len(a) > 30):
                rec = base_record(community, q, a, "unresolved")
                rec["topic"] = q
                out["unresolvedFacts"].append(rec)

    OUTPUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: len(value) for key, value in out.items()}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
