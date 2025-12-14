const SPORTSDATA_API_KEY = process.env.SPORTSDATA_API_KEY;
const BASE_URL = 'https://api.sportsdata.io/v3/cfb';

export const sportsDataService = {
  async getTeams() {
    const response = await fetch(
      `${BASE_URL}/scores/json/Teams?key=${SPORTSDATA_API_KEY}`
    );
    return response.json();
  },

  async getTeamRoster(teamId: string) {
    const response = await fetch(
      `${BASE_URL}/scores/json/Players/${teamId}?key=${SPORTSDATA_API_KEY}`
    );
    return response.json();
  },

  async getPlayer(playerId: string) {
    const response = await fetch(
      `${BASE_URL}/scores/json/Player/${playerId}?key=${SPORTSDATA_API_KEY}`
    );
    return response.json();
  },

  async getNews() {
    const response = await fetch(
      `${BASE_URL}/scores/json/News?key=${SPORTSDATA_API_KEY}`
    );
    return response.json();
  },

  async getTeamSchedule(season: string, team: string) {
    const response = await fetch(
      `${BASE_URL}/scores/json/TeamSchedule/${season}/${team}?key=${SPORTSDATA_API_KEY}`
    );
    return response.json();
  }
};
