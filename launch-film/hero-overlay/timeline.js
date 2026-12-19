// Edit cue times here (seconds on the 1:58 cut, 25 fps). [in, out]. Geometry comes from crops.json (live DOM, 19 Dec take).
window.TOTAL = 118;
window.TL = {
  L01:  [4.8, 10.8],    // Customer to Tom bubble, native crop
  L02:  [25.0, 31.8],   // 6 days, median request to sent quote, 4,830 sent quotes
  CLK1: [39.6, 40.4],   // ring on recorded click: Try a repair quote
  L03a: [51.6, 58.4],   // underline: Tom to <technician> · Internal question
  L03b: [53.6, 58.4],   // underline: <technician> to Tom · Reply from ... (technician)
  L04a: [59.8, 74.6],   // outlines on both 2026 rate card cells
  L04b: [64.6, 74.6],   // underline: over 532 similar visits
  L04c: [67.3, 74.6],   // ring: Parts catalogue cell
  CLK2: [75.6, 76.4],   // ring on recorded click: Approve the quote
  L05:  [79.0, 83.0],   // caption: Approved by a person
  L06a: [83.4, 85.4],   // caption: RELOAD
  L06b: [88.0, 92.6],   // caption: After reload, still approved
  L07:  [114.0, 117.92] // end card on paper; fades to clear over black
};
window.GEO = {"l03a_label": {"selector": ".bubble-row p 'Internal question'", "box": [765.0, 102.2, 892.5, 30.5], "text": "Tom to Mélanie Dufour · Internal question"}, "l03b_label": {"selector": ".bubble-row p 'Reply from'", "box": [765.0, 287.8, 892.5, 30.5], "text": "Mélanie Dufour to Tom · Reply from Mélanie (technician)"}, "rate_card_1": {"selector": ".table-scroll td (row 1, Source)", "box": [1323.7, 307.7, 332.5, 41.2]}, "rate_card_2": {"selector": ".table-scroll td (row 2, Source)", "box": [1323.7, 348.9, 332.5, 91.2]}, "visits": {"selector": ".table-scroll td text range", "text": "over 532 similar visits", "rects": [[1078.5, 358.3, 71.3, 21.2], [781.2, 383.3, 96.8, 21.2]]}, "parts": {"selector": ".table-scroll td (row 3, Source)", "box": [1323.7, 440.2, 332.5, 65.6]}, "clk1": {"selector": "button 'Try a repair quote'", "box": [1093.7, 507.5, 182.6, 55.0]}, "clk2": {"selector": "button 'Approve the quote'", "box": [1022.5, 150.3, 187.6, 55.0]}, "approval_line": {"selector": ".bubble-row p 'Approval:' after approve", "box": [765.0, 145.3, 892.5, 65.0]}, "approval_line_reload": {"selector": "same after reload", "box": [765.0, 145.3, 892.5, 65.0]}};
