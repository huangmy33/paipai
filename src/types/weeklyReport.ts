export interface WeeklyReportDialogueLine {
  speaker: string
  line: string
}

export interface WeeklyReportPlanet {
  planet_id: string
  planet_name: string
  emotion_core: string
  weather_metaphor: string
  signature_object: string
  arrival_line: string
  encounter: {
    who_or_what: string
    mini_dialogue: WeeklyReportDialogueLine[]
  }
  healing_action: {
    action: string
    meaning: string
  }
  takeaway_line: string
  suggested_visuals: string[]
  voiceover_paragraph: string
}

export interface PlanetTravelWeeklyReport {
  meta: {
    report_type: 'planet_travel_weekly'
    week_range: string
    user_nickname?: string
    narrator: string
    language_style: string
    version: string
  }
  opening: {
    title: string
    one_line_hook: string
    setting_line: string
  }
  itinerary: {
    planet_count: number
    planets: WeeklyReportPlanet[]
  }
  closing: {
    map_summary: string
    gift_line: string
    next_week_teaser: string
  }
}
