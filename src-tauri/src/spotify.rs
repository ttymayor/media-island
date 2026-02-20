//! Spotify Web API client — resolves a track ID from title + artist for better LRCLIB results.
//! Auth token is loaded from the `SPOTIFY_ACCESS_TOKEN` environment variable.
//! Falls back gracefully when unavailable.

use serde::Deserialize;

#[derive(Deserialize)]
struct SearchResponse {
    tracks: Tracks,
}

#[derive(Deserialize)]
struct Tracks {
    items: Vec<TrackItem>,
}

#[derive(Deserialize)]
struct TrackItem {
    id: String,
}

/// Try to resolve a Spotify track ID for the given title and artist.
/// Returns `None` if the access token is unavailable or the search fails.
pub async fn resolve_track_id(title: &str, artist: &str) -> Option<String> {
    let token = std::env::var("SPOTIFY_ACCESS_TOKEN").ok()?;

    let query = format!("track:{title} artist:{artist}");
    let url = format!(
        "https://api.spotify.com/v1/search?q={}&type=track&limit=1",
        urlencoding::encode(&query)
    );

    let client = reqwest::Client::new();
    let resp = client
        .get(&url)
        .bearer_auth(&token)
        .send()
        .await
        .ok()?;

    if !resp.status().is_success() {
        return None;
    }

    let data: SearchResponse = resp.json().await.ok()?;
    data.tracks.items.into_iter().next().map(|t| t.id)
}
