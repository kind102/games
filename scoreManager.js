/**
 * Score Manager - Local + Google Sheets Persistence
 */

(function () {
    const STORAGE_KEY = 'minigame_highscores';
    const SHEETS_URL_KEY = 'minigame_sheets_url';
    const PLAYER_NAME_KEY = 'minigame_player_name';

    // Load scores from localStorage
    function getLocalScores() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
        } catch (e) {
            return {};
        }
    }

    // Save scores to localStorage
    function setLocalScores(scores) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
    }

    // Get the stored player name
    function getPlayerName() {
        return localStorage.getItem(PLAYER_NAME_KEY) || 'Player';
    }

    // Set the player name
    function setPlayerName(name) {
        localStorage.setItem(PLAYER_NAME_KEY, name || 'Player');
    }

    // Get the Google Sheets URL
    function getSheetsUrl() {
        return localStorage.getItem(SHEETS_URL_KEY) || '';
    }

    // Set the Google Sheets URL
    function setSheetsUrl(url) {
        localStorage.setItem(SHEETS_URL_KEY, url || '');
    }

    /**
     * Save a score for a game.
     * @param {string} gameId - e.g. 'tetris', 'snake', '2048'
     * @param {number} score - The score to save
     */
    function saveScore(gameId, score) {
        const scores = getLocalScores();
        if (!scores[gameId]) scores[gameId] = [];

        const entry = {
            score: score,
            player: getPlayerName(),
            date: new Date().toISOString().slice(0, 10)
        };

        scores[gameId].push(entry);
        // Keep top 10 per game
        scores[gameId].sort((a, b) => b.score - a.score);
        scores[gameId] = scores[gameId].slice(0, 10);
        setLocalScores(scores);

        // Sync to Google Sheets if URL is configured
        const sheetsUrl = getSheetsUrl();
        if (sheetsUrl) {
            syncToSheets(sheetsUrl, gameId, entry);
        }

        return scores[gameId];
    }

    /**
     * Get local high scores for a game
     */
    function getScores(gameId) {
        const scores = getLocalScores();
        return scores[gameId] || [];
    }

    /**
     * Get all high scores
     */
    function getAllScores() {
        return getLocalScores();
    }

    /**
     * Sync a score entry to Google Sheets
     */
    function syncToSheets(url, gameId, entry) {
        try {
            fetch(url, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    game: gameId,
                    player: entry.player,
                    score: entry.score,
                    date: entry.date
                })
            }).catch(err => console.warn('Sheets sync failed:', err));
        } catch (e) {
            console.warn('Sheets sync error:', e);
        }
    }

    /**
     * Fetch scores from Google Sheets
     */
    function fetchFromSheets(callback) {
        const url = getSheetsUrl();
        if (!url) { callback(null); return; }

        fetch(url + '?action=get')
            .then(res => res.json())
            .then(data => callback(data))
            .catch(err => {
                console.warn('Sheets fetch failed:', err);
                callback(null);
            });
    }

    // Expose API globally
    window.ScoreManager = {
        saveScore,
        getScores,
        getAllScores,
        getPlayerName,
        setPlayerName,
        getSheetsUrl,
        setSheetsUrl,
        fetchFromSheets
    };
})();
