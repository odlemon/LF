import json
import os
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch, mm
from reportlab.platypus import (
    Image, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
RUN_DIR = ROOT / "test-results" / "demo-journey"
STATE = json.loads((RUN_DIR / "state.json").read_text(encoding="utf-8"))
OUTPUT = ROOT / "output" / "pdf" / "LYSP-High-Value-Demo-Workflow-Report.pdf"
OUTPUT.parent.mkdir(parents=True, exist_ok=True)

INK = colors.HexColor("#142434")
NAVY = colors.HexColor("#102331")
TEAL = colors.HexColor("#0C8F85")
MINT = colors.HexColor("#E8F6F3")
GOLD = colors.HexColor("#F3B544")
PALE_GOLD = colors.HexColor("#FFF6E5")
RED = colors.HexColor("#A93232")
PALE_RED = colors.HexColor("#FFF0EF")
MUTED = colors.HexColor("#60717E")
LINE = colors.HexColor("#DCE4E8")
PALE = colors.HexColor("#F4F7F8")
WHITE = colors.white

PAGE_W, PAGE_H = A4
LEFT = RIGHT = 15 * mm
TOP = 17 * mm
BOTTOM = 15 * mm
CONTENT_W = PAGE_W - LEFT - RIGHT

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(
    name="CoverKicker", fontName="Helvetica-Bold", fontSize=9, leading=12,
    textColor=TEAL, spaceAfter=7, tracking=1.0,
))
styles.add(ParagraphStyle(
    name="CoverTitle", fontName="Helvetica-Bold", fontSize=25, leading=30,
    textColor=WHITE, spaceAfter=8,
))
styles.add(ParagraphStyle(
    name="CoverSubtitle", fontName="Helvetica", fontSize=11, leading=16,
    textColor=colors.HexColor("#D8E4E8"),
))
styles.add(ParagraphStyle(
    name="H1x", fontName="Helvetica-Bold", fontSize=16, leading=20,
    textColor=INK, spaceAfter=5,
))
styles.add(ParagraphStyle(
    name="Deck", fontName="Helvetica", fontSize=9, leading=13,
    textColor=MUTED, spaceAfter=9,
))
styles.add(ParagraphStyle(
    name="H2x", fontName="Helvetica-Bold", fontSize=10.5, leading=14,
    textColor=INK, spaceBefore=7, spaceAfter=5,
))
styles.add(ParagraphStyle(
    name="Bodyx", fontName="Helvetica", fontSize=8.7, leading=12.3,
    textColor=INK, spaceAfter=5,
))
styles.add(ParagraphStyle(
    name="Smallx", fontName="Helvetica", fontSize=7.3, leading=9.5,
    textColor=MUTED, spaceAfter=2,
))
styles.add(ParagraphStyle(
    name="Cell", fontName="Helvetica", fontSize=7.8, leading=10,
    textColor=INK,
))
styles.add(ParagraphStyle(
    name="CellSmall", fontName="Helvetica", fontSize=7.0, leading=8.8,
    textColor=INK,
))
styles.add(ParagraphStyle(
    name="CellHead", fontName="Helvetica-Bold", fontSize=7.4, leading=9,
    textColor=WHITE,
))
styles.add(ParagraphStyle(
    name="Metric", fontName="Helvetica-Bold", fontSize=15, leading=18,
    textColor=INK, alignment=TA_LEFT,
))
styles.add(ParagraphStyle(
    name="MetricLabel", fontName="Helvetica-Bold", fontSize=7, leading=9,
    textColor=MUTED, spaceAfter=4, tracking=0.5,
))
styles.add(ParagraphStyle(
    name="Callout", fontName="Helvetica", fontSize=8.1, leading=11.4,
    textColor=INK,
))
styles.add(ParagraphStyle(
    name="FindingTitle", fontName="Helvetica-Bold", fontSize=8.7, leading=10.5,
    textColor=INK,
))
styles.add(ParagraphStyle(
    name="FindingBody", fontName="Helvetica", fontSize=7.4, leading=9.7,
    textColor=INK,
))
styles.add(ParagraphStyle(
    name="CenterSmall", fontName="Helvetica", fontSize=7.4, leading=9.2,
    textColor=MUTED, alignment=TA_CENTER,
))


def P(text, style="Bodyx"):
    return Paragraph(text, styles[style])


def plain(value):
    return escape(str(value if value is not None else ""))


def money(value, currency="USD", decimals=0):
    amount = float(value or 0)
    symbol = "$" if currency == "USD" else ("GBP " if currency == "GBP" else f"{currency} ")
    return f"{symbol}{amount:,.{decimals}f}"


def draw_page(canvas, doc):
    canvas.saveState()
    if doc.page > 1:
        canvas.setStrokeColor(LINE)
        canvas.setLineWidth(0.55)
        canvas.line(LEFT, PAGE_H - 10.5 * mm, PAGE_W - RIGHT, PAGE_H - 10.5 * mm)
        canvas.setFont("Helvetica-Bold", 7.2)
        canvas.setFillColor(INK)
        canvas.drawString(LEFT, PAGE_H - 8 * mm, "LYSP  /  DEMO WORKFLOW REPORT")
        canvas.setFont("Helvetica", 7.0)
        canvas.setFillColor(MUTED)
        canvas.drawRightString(PAGE_W - RIGHT, PAGE_H - 8 * mm, "6 NOVEMBER 2026")
    canvas.setStrokeColor(LINE)
    canvas.setLineWidth(0.55)
    canvas.line(LEFT, 10 * mm, PAGE_W - RIGHT, 10 * mm)
    canvas.setFont("Helvetica", 7)
    canvas.setFillColor(MUTED)
    canvas.drawString(LEFT, 6.2 * mm, "SYNTHETIC DEMO DATA  |  LIVE FIRM TENANT")
    canvas.drawRightString(PAGE_W - RIGHT, 6.2 * mm, f"{doc.page}")
    canvas.restoreState()


def heading(number, title, deck):
    return [
        P(f"{number}  {plain(title)}", "H1x"),
        P(plain(deck), "Deck"),
    ]


def table(rows, widths, header=True, font="Cell", padd=5, repeat=1):
    converted = []
    for ri, row in enumerate(rows):
        converted.append([
            cell if isinstance(cell, (Paragraph, Image, Table))
            else P(plain(cell), "CellHead" if header and ri == 0 else font)
            for cell in row
        ])
    t = Table(converted, colWidths=widths, repeatRows=repeat if header else 0, hAlign="LEFT")
    ts = [
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), padd),
        ("RIGHTPADDING", (0, 0), (-1, -1), padd),
        ("TOPPADDING", (0, 0), (-1, -1), padd),
        ("BOTTOMPADDING", (0, 0), (-1, -1), padd),
        ("LINEBELOW", (0, -1), (-1, -1), 0.5, LINE),
        ("INNERGRID", (0, 0), (-1, -1), 0.35, LINE),
        ("BOX", (0, 0), (-1, -1), 0.45, LINE),
    ]
    if header:
        ts.extend([
            ("BACKGROUND", (0, 0), (-1, 0), NAVY),
            ("TEXTCOLOR", (0, 0), (-1, 0), WHITE),
        ])
        for ri in range(1, len(converted)):
            if ri % 2 == 0:
                ts.append(("BACKGROUND", (0, ri), (-1, ri), PALE))
    t.setStyle(TableStyle(ts))
    return t


def callout(text, fill=PALE_GOLD, edge=GOLD):
    t = Table([[P(text, "Callout")]], colWidths=[CONTENT_W], hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), fill),
        ("BOX", (0, 0), (-1, -1), 0.8, edge),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    return t


def image_box(path, max_width, max_height):
    p = Path(path)
    if not p.exists():
        return P(f"Screenshot not available: {plain(p.name)}", "Smallx")
    img = Image(str(p))
    img._restrictSize(max_width, max_height)
    frame = Table([[img]], colWidths=[max_width], hAlign="LEFT")
    frame.setStyle(TableStyle([
        ("BOX", (0, 0), (-1, -1), 0.6, LINE),
        ("BACKGROUND", (0, 0), (-1, -1), WHITE),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 2),
        ("RIGHTPADDING", (0, 0), (-1, -1), 2),
        ("TOPPADDING", (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
    ]))
    return frame


def metric_card(label, value, detail=""):
    contents = [P(plain(label.upper()), "MetricLabel"), P(plain(value), "Metric")]
    if detail:
        contents.append(P(plain(detail), "Smallx"))
    t = Table([[contents]], colWidths=[CONTENT_W / 3 - 4], hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PALE),
        ("BOX", (0, 0), (-1, -1), 0.45, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    return t


def compact_screenshot_pair(left_path, left_caption, right_path, right_caption):
    left = [image_box(left_path, 3.35 * inch, 2.65 * inch), P(plain(left_caption), "CenterSmall")]
    right = [image_box(right_path, 3.35 * inch, 2.65 * inch), P(plain(right_caption), "CenterSmall")]
    t = Table([[left, right]], colWidths=[3.45 * inch, 3.45 * inch], hAlign="LEFT")
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 2),
        ("RIGHTPADDING", (0, 0), (-1, -1), 2),
        ("TOPPADDING", (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
    ]))
    return t


def finding(severity, title, observation, action):
    sev_color = RED if severity == "HIGH" else TEAL
    badge = Table([[P(f"<b>{severity}</b>", "CenterSmall")]], colWidths=[0.68 * inch])
    badge.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PALE_RED if severity == "HIGH" else MINT),
        ("BOX", (0, 0), (-1, -1), 0.6, sev_color),
        ("TEXTCOLOR", (0, 0), (-1, -1), sev_color),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    detail = [P(plain(title), "FindingTitle"),
              P(f"<b>Observed:</b> {plain(observation)}", "FindingBody"),
              P(f"<b>Next step:</b> {plain(action)}", "FindingBody")]
    row = Table([[badge, detail]], colWidths=[0.8 * inch, CONTENT_W - 0.8 * inch], hAlign="LEFT")
    row.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOX", (0, 0), (-1, -1), 0.4, LINE),
        ("BACKGROUND", (0, 0), (-1, -1), WHITE),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return row


events = STATE.get("events", [])
by_step = {e.get("step"): e for e in events}
summary = STATE.get("dataRoomAfterSeed", {})
scope = STATE.get("officialScope", {})
phases = scope.get("phases", [])
phase_rows = []
for phase in phases:
    tasks = phase.get("tasks", [])
    hours = sum(float(task.get("estimatedHours") or 0) for task in tasks)
    phase_rows.append([phase.get("name", ""), len(tasks), f"{hours:,.0f} h"])
total_hours = sum(sum(float(t.get("estimatedHours") or 0) for t in p.get("tasks", [])) for p in phases)
approved = STATE.get("officialApprovedScenario", {})
neg = STATE.get("finalNegotiation", {})
rounds = neg.get("rounds", [])
client_round = next((r for r in rounds if r.get("party") == "CLIENT" and r.get("action") == "COUNTER"), {})
firm_round = next((r for r in rounds if r.get("party") == "FIRM" and r.get("action") == "COUNTER"), {})
vol = STATE.get("volumeDashboard", {})
volume_events = [e for e in events if e.get("step") == "synthetic_projected_volume_spend_added"]
credits_pending = sum(float(c.get("retroactiveAdjustmentAmount") or 0) for c in vol.get("tierCrossings", []))
screens = STATE.get("screenshots", {})

styles["Bodyx"].alignment = TA_LEFT
doc = SimpleDocTemplate(
    str(OUTPUT), pagesize=A4, rightMargin=RIGHT, leftMargin=LEFT,
    topMargin=TOP, bottomMargin=BOTTOM,
    title="LYSP High-Value Demo Workflow Report",
    author="LYSP Product Review",
    subject="Synthetic end-to-end matter pricing, approval, negotiation and engagement workflow",
)
story = []

# Page 1: executive snapshot
cover = Table([[
    [P("LYSP  /  PRODUCT WORKFLOW REVIEW", "CoverKicker"),
     P("High-value matter\nfrom intake to engagement", "CoverTitle"),
     P("A synthetic first-client scenario across the Data Room, pricing, approvals, negotiation, client portal and volume discounts.", "CoverSubtitle")]
]], colWidths=[CONTENT_W])
cover.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (-1, -1), NAVY),
    ("BOX", (0, 0), (-1, -1), 0, NAVY),
    ("LEFTPADDING", (0, 0), (-1, -1), 15),
    ("RIGHTPADDING", (0, 0), (-1, -1), 15),
    ("TOPPADDING", (0, 0), (-1, -1), 17),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 16),
]))
story.extend([cover, Spacer(1, 8), P("RUN SUMMARY", "H2x")])
cards = [
    metric_card("Agreed matter fee", money(neg.get("latestGrossFees"), neg.get("currency", "USD"), 0), "15% negotiated discount"),
    metric_card("Confirmed scope", f"{len(phases)} phases", f"{total_hours:,.0f} estimated hours"),
    metric_card("Data Room context", "8 + 21", "synthetic matters + time entries"),
    metric_card("Pricing approval", "2 stages", "Partner, then Finance"),
    metric_card("Client response", "Accepted", "engagement pack acknowledged"),
    metric_card("FY2027 volume", "7% tier", money(vol.get("cumulativeSpend"), vol.get("currency", "USD"), 0) + " projected spend"),
]
cards_table = Table([[cards[0], cards[1], cards[2]], [cards[3], cards[4], cards[5]]],
                    colWidths=[CONTENT_W / 3] * 3, hAlign="LEFT")
cards_table.setStyle(TableStyle([
    ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ("LEFTPADDING", (0, 0), (-1, -1), 0),
    ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ("TOPPADDING", (0, 0), (-1, -1), 2),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
]))
story.extend([cards_table, Spacer(1, 8), P("What was run", "H2x")])
story.append(P(
    "Inside Ashworth Meridian LLP, the demo client was <b>DEMO - Asterion Grid Storage plc</b>, a fictional UK energy company. Its first external proposal covered a buyer-side acquisition of a seven-site, approximately 600 MW battery portfolio, with an indicative enterprise value of GBP 425 million. The accepted fee was USD 439,428.75 after a 15% negotiated discount.",
    "Bodyx"))
story.append(P(
    "The workflow used synthetic historical comparables, a five-phase 840-hour scope, three pricing options, Partner and Finance approval, a client counter, a firm counter, client acceptance, an acknowledged engagement pack and a separate annual volume program.",
    "Bodyx"))
story.append(callout(
    "<b>Environment:</b> The app is the live production tenant (firm_lysp), not an isolated sandbox. The client, matter, imported comparables, time records and future spend rows are synthetic and tagged DEMO; the portal email uses the reserved .test domain. No firm pricing or approval configuration was changed. These records persist in the live tenant.",
    PALE_GOLD, GOLD))
story.append(Spacer(1, 5))
story.append(P("At a glance", "H2x"))
story.append(table([
    ["Area", "Outcome"],
    ["Data context", "Firm Data Room rose from 293 past matters and 250 time entries to 301 and 271; readiness remained HIGH."],
    ["Client-facing offer", f"Fixed fee {money(approved.get('grossFees'), approved.get('currency', 'USD'), 0)} after 12% opening discount; 47.85% displayed margin; 85% AI confidence."],
    ["Negotiation", f"Client's {client_round.get('discountPct')}% counter fell below the 32% margin floor and was blocked. Firm countered at 15%; client accepted."],
    ["Volume illustration", f"Three future-dated DEMO projections reached {money(vol.get('cumulativeSpend'), vol.get('currency', 'USD'), 0)} and the 7% tier. Pending credits total {money(credits_pending, vol.get('currency', 'USD'), 0)}."],
], [1.25 * inch, CONTENT_W - 1.25 * inch], font="Cell", padd=4))

# Page 2: data room
story.append(PageBreak())
story.extend(heading("01", "Data Room and comparable context", "Synthetic source data was imported through the firm's Data Room and processed before pricing."))
story.append(table([
    ["Measure", "Before this run", "Added", "After import"],
    ["Past matters", "293", "8 synthetic M&A comparables", "301"],
    ["Time entries", "250", "21 linked synthetic entries", "271"],
    ["Data readiness", "HIGH", "22 practice areas", "HIGH"],
    ["Documents processed", "13 / 14", "2 processed", "15 / 16"],
], [1.2 * inch, 1.15 * inch, 2.65 * inch, CONTENT_W - 5 * inch], font="Cell", padd=4))
story.append(Spacer(1, 6))
story.append(P("The M&A batch contains fictional UK and cross-border energy transactions dated 2022-2025, including fees, estimated and actual hours, complexity, outcomes and margins. The linked time ledger contains partner, senior associate, associate and paralegal hours across the same synthetic matters. Both files mapped successfully with zero failed rows.", "Bodyx"))
story.append(callout(
    "The 15/16 document count includes an older empty UAT upload that was already pending before this run. Both newly added DEMO documents are complete and correctly mapped.",
    PALE, LINE))
story.append(Spacer(1, 7))
story.append(image_box(screens.get("01-data-room-demo-seed.png", ""), CONTENT_W, 5.0 * inch))
story.append(Spacer(1, 4))
story.append(P("Data Room overview after import. Screenshot: 01-data-room-demo-seed.png.", "Smallx"))

# Page 3: matter scope and pricing
story.append(PageBreak())
story.extend(heading("02", "First mandate, scope and price", "The client-facing matter is the fully phased request. A smaller AI intake trial remains internal and was never sent to the client."))
story.append(P("<b>Client:</b> DEMO - Asterion Grid Storage plc, UK corporate, strategic tier. <b>Matter:</b> buyer-side acquisition of Emberline Battery Parks Ltd, a fictional seven-site UK battery portfolio. Target signing: 12 weeks; completion: about 16 weeks. Indicative enterprise value: GBP 425 million.", "Bodyx"))
story.append(P("Confirmed scope", "H2x"))
story.append(table([["Phase", "Tasks", "Hours"]] + phase_rows + [["Total", sum(len(p.get("tasks", [])) for p in phases), f"{total_hours:,.0f} h"]],
                   [CONTENT_W - 1.7 * inch, 0.75 * inch, 0.95 * inch], font="Cell", padd=4))
story.append(Spacer(1, 4))
story.append(P("Included work covers deal structuring, diligence across seven sites, the English-law share purchase agreement and disclosure, regulatory and consent tracking, and signing and completion. Exclusions include tax advice, financing-document drafting, physical engineering or environmental inspections, litigation and post-close integration. Seven scope assumptions and risks were recorded.", "Bodyx"))
story.append(P("Pricing options", "H2x"))
scenario_rows = [["Option", "Gross fee", "Cost", "Margin", "Confidence"]]
for s in STATE.get("officialScenarios", []):
    scenario_rows.append([
        s.get("model", "").replace("_", " "),
        money(s.get("grossFees"), s.get("currency", "USD"), 0),
        money(s.get("estimatedCost"), s.get("currency", "USD"), 0),
        f"{float(s.get('marginPct') or 0):.2f}%",
        f"{s.get('confidence', '')}%",
    ])
scenario_rows.append(["Preferred fixed fee after 12% discount", money(approved.get("grossFees"), approved.get("currency", "USD"), 0), money(approved.get("estimatedCost"), approved.get("currency", "USD"), 0), f"{float(approved.get('marginPct') or 0):.2f}%", f"{approved.get('aiConfidence', '')}%"])
story.append(table(scenario_rows, [2.35 * inch, 1.05 * inch, 0.9 * inch, 0.8 * inch, CONTENT_W - 5.1 * inch], font="CellSmall", padd=3))
story.append(Spacer(1, 5))
story.append(callout(
    "<b>Currency check:</b> The transaction value and matter facts are in GBP, while the active firm rate card generated a USD fee proposal. Confirm the client's agreed quote currency before using these numbers outside the synthetic demo.",
    PALE_GOLD, GOLD))

# Page 4: approvals
story.append(PageBreak())
story.extend(heading("03", "Two-stage approval", "The existing matrix routes discounts of 10% or more to Finance after Partner review. The 12% opening discount exercised that route."))
story.append(table([
    ["Stage", "Actor", "Decision", "Result"],
    ["Partner", "UAT partner reviewer", "Reviewed scope, comparables, exclusions and 12% offer", "PENDING_FINANCE"],
    ["Finance", "UAT finance reviewer", "Approved the proposed volume-led business case", "APPROVED"],
], [0.8 * inch, 1.45 * inch, 3.0 * inch, CONTENT_W - 5.25 * inch], font="CellSmall", padd=4))
story.append(Spacer(1, 7))
story.append(compact_screenshot_pair(
    screens.get("06-full-scope-partner-queue.png", ""),
    "Partner queue showed the $455,000 proposal awaiting review.",
    screens.get("07-full-scope-finance-queue.png", ""),
    "Finance queue showed no items while the request awaited Finance.",
))
story.append(Spacer(1, 8))
story.append(callout(
    "<b>Workflow finding:</b> The Finance user's browser queue was empty at the exact point the scenario was PENDING_FINANCE. The authorized Finance decision endpoint accepted the approval and moved the scenario to APPROVED, so the decision path works but the review queue does not surface the work to the intended reviewer.",
    PALE_RED, RED))
story.append(Spacer(1, 6))
story.append(P("The approved scenario was COSTED, with estimated cost USD 237,300, 47.85% margin after the opening discount, and 85% AI confidence. Eight comparable matters appeared in its pricing workspace.", "Bodyx"))

# Page 5: negotiation and engagement
story.append(PageBreak())
story.extend(heading("04", "Client negotiation and engagement", "The client portal received the proposal, made a counter, accepted the revised fee and acknowledged the engagement pack."))
story.append(table([
    ["Round", "Party / action", "Fee", "Discount", "Margin"],
    ["Opening", "Firm offer", money(rounds[0].get("grossFees"), neg.get("currency", "USD"), 2), f"{rounds[0].get('discountPct')}%", f"{rounds[0].get('marginPct')}%"],
    ["Counter", "Client request", money(client_round.get("grossFees"), neg.get("currency", "USD"), 2), f"{client_round.get('discountPct')}%", f"{client_round.get('marginPct')}%"],
    ["Counter", "Firm revised offer", money(firm_round.get("grossFees"), neg.get("currency", "USD"), 2), f"{firm_round.get('discountPct')}%", f"{firm_round.get('marginPct')}%"],
    ["Accepted", "Client acceptance", money(neg.get("latestGrossFees"), neg.get("currency", "USD"), 2), f"{neg.get('latestDiscountPct')}%", f"{neg.get('latestMarginPct')}%"],
], [0.7 * inch, 1.35 * inch, 1.65 * inch, 0.8 * inch, CONTENT_W - 4.5 * inch], font="CellSmall", padd=3))
story.append(Spacer(1, 5))
story.append(callout(
    f"The client asked for {client_round.get('discountPct')}%. Acceptance returned HTTP {STATE.get('guardrailProbe', {}).get('status')} because the offer produced a {client_round.get('marginPct')}% margin, below the firm's 32% floor. The firm countered at 15%; the client accepted at {money(neg.get('latestGrossFees'), neg.get('currency', 'USD'), 2)} and 46% margin.",
    MINT, TEAL))
story.append(Spacer(1, 6))
story.append(compact_screenshot_pair(
    screens.get("09-firm-negotiation-agreed.png", ""),
    "Firm negotiation detail after agreement. The advisor panel exposed an internal instruction.",
    screens.get("10-client-agreement-and-engagement.png", ""),
    "Client portal showed AGREED and engagement acknowledged.",
))
story.append(Spacer(1, 6))
story.append(P(
    "The engagement pack reached ACKNOWLEDGED. Its matter scope says the acquisition agreement is English-law, but the generated letter used governing law "
    + plain(STATE.get("engagementPack", {}).get("governingLaw"))
    + " and the firm's New York address. That is a material template mismatch in a client-accepted document. The portal also retained a temporary-password warning after invite redemption.",
    "Bodyx"))

# Page 6: volume discounts
story.append(PageBreak())
story.extend(heading("05", "FY2027 volume discount illustration", "A separate synthetic program shows how cumulative spend crosses tiers and creates credit adjustments."))
story.append(table([
    ["Tier", "Spend threshold", "Rate"],
    ["DEMO Growth", "$250,000", "3%"],
    ["DEMO Strategic", "$600,000", "5%"],
    ["DEMO Enterprise", "$1,000,000", "7%"],
], [CONTENT_W - 2.2 * inch, 1.35 * inch, 0.85 * inch], font="Cell", padd=4))
story.append(Spacer(1, 5))
spend_rows = [["DEMO projection reference", "Date", "Amount"]]
for ev in volume_events:
    spend_rows.append([
        ev.get("invoiceReference", ""), ev.get("spendDate", ""), money(ev.get("amount"), vol.get("currency", "USD"), 0)
    ])
story.append(table(spend_rows, [CONTENT_W - 2.8 * inch, 1.15 * inch, 1.65 * inch], font="CellSmall", padd=3))
story.append(Spacer(1, 5))
story.append(P(
    f"The active annual program recorded {money(vol.get('cumulativeSpend'), vol.get('currency', 'USD'), 0)} cumulative projected spend, reached DEMO Enterprise at 7%, and calculated {money(vol.get('savingsToDate'), vol.get('currency', 'USD'), 0)} in savings to date. Three tier adjustments totaling {money(credits_pending, vol.get('currency', 'USD'), 0)} were still PENDING; none had been issued.",
    "Bodyx"))
story.append(callout(
    "These are future-dated, manually entered DEMO projections, not invoices or actual Asterion spend. The product stores them as spend records, so they should not be described as realized client savings. The dashboard's 'savings to date' is higher than the pending credit ledger; treat it as a modeled figure until the calculation and issuance state are reconciled.",
    PALE_GOLD, GOLD))
story.append(Spacer(1, 7))
story.append(image_box(screens.get("11-volume-discount-program.png", ""), CONTENT_W, 4.45 * inch))
story.append(Spacer(1, 4))
story.append(P("Active volume program after all three synthetic spend rows were entered.", "Smallx"))

# Page 7: findings and record index
story.append(PageBreak())
story.extend(heading("06", "Product findings and demo readiness", "These are the main issues surfaced during this run. Client-facing use should wait until the high-priority items are resolved."))
items = [
    ("HIGH", "Finance approval queue omits Finance-stage work", "The Finance user saw an empty approvals table while the selected scenario awaited Finance, although the Finance decision endpoint accepted approval.", "Route the queue by current stage permission and show assigned Finance decisions; verify with a live Finance browser session."),
    ("HIGH", "Engagement letter jurisdiction conflicts with scope", f"The scope specifies English law; the acknowledged pack used {STATE.get('engagementPack', {}).get('governingLaw')} and a New York firm address.", "Add matter-level jurisdiction and governing-law controls. Require review of generated letter fields before send and acknowledgement."),
    ("HIGH", "Closed negotiation advisor displayed internal instruction", "The firm-side negotiation panel visibly rendered an internal workflow instruction after the negotiation closed.", "Keep system/developer instructions out of conversation history and filter generated internal content before rendering."),
    ("MEDIUM", "Portal shows a temporary-password warning after invite redemption", "After the one-time invite was redeemed, the portal still showed a must-change-password warning. Settings asks for the current password; a portal password-reset route exists, but that reset journey was not exercised in this demo.", "Verify an invited client can use the reset email to set a password, then make the next step clear in the portal and confirm the warning clears."),
    ("MEDIUM", "Intake produced an incomplete first scope", "The full intake prompt yielded one phase and a USD 10,500 discounted quote. Confirmation locked that scope; a separate five-phase structured scope was needed for the real client-facing proposal.", "Require human scope review and completeness checks before confirmation, and support a safe revise path after confirmation."),
    ("MEDIUM", "Matter currency and pricing currency differ", "The fictional deal value was GBP 425 million, but the active rate card generated a USD proposal and the engagement letter defaulted to US governing law.", "Confirm quote currency and legal jurisdiction explicitly for each matter before sending the proposal or engagement pack."),
    ("MEDIUM", "Volume savings can be mistaken for issued credits", f"The dashboard showed {money(vol.get('savingsToDate'), vol.get('currency', 'USD'), 0)} savings while {money(credits_pending, vol.get('currency', 'USD'), 0)} in tier adjustments remained pending.", "Label modeled savings separately from approved/issued credits and reconcile the dashboard to the adjustment ledger."),
]
for item in items:
    story.append(finding(*item))
    story.append(Spacer(1, 3))
story.append(Spacer(1, 3))
story.append(P("Demo record index", "H2x"))
story.append(table([
    ["Record", "Identifier"],
    ["Client", STATE.get("clientUid", "")],
    ["Internal one-phase intake trial - do not present", STATE.get("stagingRequestUid", "")],
    ["Full-scope client-facing matter", STATE.get("officialRequestUid", "")],
    ["Approved pricing scenario", STATE.get("officialScenarioUid", "")],
    ["Negotiation and engagement pack", f"{STATE.get('negotiationUid', '')} / {STATE.get('engagementPack', {}).get('uid', '')}"],
    ["FY2027 volume program", STATE.get("volumeProgramUid", "")],
], [2.75 * inch, CONTENT_W - 2.75 * inch], font="CellSmall", padd=3))
story.append(Spacer(1, 4))
story.append(P("Recommendation: keep every record marked DEMO, do not use the initial USD 10,500 scope trial in a customer walkthrough, and treat the acknowledged engagement pack and projected volume figures as test artifacts until the findings above are resolved.", "Smallx"))

doc.build(story, onFirstPage=draw_page, onLaterPages=draw_page)
print(f"CREATED {OUTPUT}")
print(f"PAGES expected=7 screenshots={len(screens)} size={OUTPUT.stat().st_size}")
