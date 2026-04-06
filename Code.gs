const SHEET_NAME = "BookLogs";

function doPost(e) {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    if (!sheet) {
      return ContentService.createTextOutput(JSON.stringify({ error: "Sheet 'BookLogs' not found. Run setupSheet() first." }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    // Parse the JSON body
    const data = JSON.parse(e.postData.contents);
    
    // Columns: Timestamp | Action | Book Title | Book ID | Member Name | Member ID | Due Date | Return Date | Fine Amount
    const rowData = [
      new Date(),
      data.action || "",
      data.bookTitle || "",
      data.bookId || "",
      data.memberName || "",
      data.memberId || "",
      data.dueDate || "",
      data.returnDate || "",
      data.fineAmount || 0
    ];
    
    sheet.appendRow(rowData);
    
    return ContentService.createTextOutput(JSON.stringify({ success: true, message: "Log appended successfully." }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ error: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    if (!sheet) {
      return ContentService.createTextOutput(JSON.stringify({ error: "Sheet 'BookLogs' not found." }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    if (values.length <= 1) {
      return ContentService.createTextOutput(JSON.stringify([]))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    const headers = values[0];
    const rows = values.slice(1);
    
    const jsonArray = rows.map(row => {
      let obj = {};
      headers.forEach((header, index) => {
        obj[header] = row[index];
      });
      return obj;
    });
    
    return ContentService.createTextOutput(JSON.stringify(jsonArray))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ error: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Helper function to easily initialize the Google Sheet with correct headers
function setupSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    const headers = ["Timestamp", "Action", "Book Title", "Book ID", "Member Name", "Member ID", "Due Date", "Return Date", "Fine Amount"];
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  } else {
    // If sheet exists but user wants to reset headers
    const headers = ["Timestamp", "Action", "Book Title", "Book ID", "Member Name", "Member ID", "Due Date", "Return Date", "Fine Amount"];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  }
}
