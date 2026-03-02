/**
 * =====================================================
 * Google Apps Script - Score Bridge for Mini-Game Portal
 * =====================================================
 * 
 * 사용 방법:
 * 1. Google 스프레드시트를 새로 만드세요.
 * 2. 상단 메뉴에서 [확장 프로그램] > [Apps Script]를 클릭하세요.
 * 3. 기존 코드를 모두 지우고 이 파일의 내용을 붙여넣으세요.
 * 4. [배포] > [새 배포]를 클릭하세요.
 * 5. 유형: "웹 앱", 실행 사용자: "나", 액세스 권한: "모든 사용자"로 설정합니다.
 * 6. [배포]를 클릭하고 생성된 URL을 복사합니다.
 * 7. 미니게임 포털의 Settings에서 해당 URL을 입력하면 완료!
 */

function doPost(e) {
    try {
        var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
        var data = JSON.parse(e.postData.contents);

        // Add header row if sheet is empty
        if (sheet.getLastRow() === 0) {
            sheet.appendRow(['Game', 'Player', 'Score', 'Date', 'Timestamp']);
        }

        sheet.appendRow([
            data.game,
            data.player,
            data.score,
            data.date,
            new Date().toISOString()
        ]);

        return ContentService
            .createTextOutput(JSON.stringify({ result: 'success' }))
            .setMimeType(ContentService.MimeType.JSON);
    } catch (err) {
        return ContentService
            .createTextOutput(JSON.stringify({ result: 'error', error: err.toString() }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}

function doGet(e) {
    try {
        var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
        var data = sheet.getDataRange().getValues();

        if (data.length <= 1) {
            return ContentService
                .createTextOutput(JSON.stringify({ scores: {} }))
                .setMimeType(ContentService.MimeType.JSON);
        }

        var scores = {};
        // Skip header row
        for (var i = 1; i < data.length; i++) {
            var game = data[i][0];
            if (!scores[game]) scores[game] = [];
            scores[game].push({
                player: data[i][1],
                score: data[i][2],
                date: data[i][3]
            });
        }

        // Sort and limit top 10 per game
        for (var game in scores) {
            scores[game].sort(function (a, b) { return b.score - a.score; });
            scores[game] = scores[game].slice(0, 10);
        }

        return ContentService
            .createTextOutput(JSON.stringify({ scores: scores }))
            .setMimeType(ContentService.MimeType.JSON);
    } catch (err) {
        return ContentService
            .createTextOutput(JSON.stringify({ result: 'error', error: err.toString() }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}
