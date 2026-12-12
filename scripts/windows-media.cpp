#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <winrt/Windows.Data.Json.h>
#include <winrt/Windows.Media.Control.h>
#include <algorithm>
#include <cmath>
#include <cwctype>
#include <iostream>
#include <string>

using namespace winrt;
using namespace Windows::Media::Control;
using namespace Windows::Data::Json;
using Session = GlobalSystemMediaTransportControlsSession;

bool matches(std::wstring id, bool spotify) {
    std::transform(id.begin(), id.end(), id.begin(), [](wchar_t c) {return std::towlower(c);});
    if (spotify) return id == L"spotify.exe" || id == L"spotify" ||
        id.ends_with(L"\\spotify.exe") || id.starts_with(L"spotifyab.spotifymusic_");
    return id == L"applemusic.exe" || id.ends_with(L"\\applemusic.exe") ||
        id.starts_with(L"appleinc.applemusic_");
}

int wmain(int argc, wchar_t** argv) try {
    init_apartment();
    if (argc < 3) return 2;
    const std::wstring provider(argv[1]), action(argv[2]);
    if (provider != L"spotify" && provider != L"apple") return 2;
    const bool spotify = provider == L"spotify";
    auto manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync().get();
    Session selected{nullptr};
    for (auto const& session : manager.GetSessions()) {
        if (!matches(session.SourceAppUserModelId().c_str(), spotify)) continue;
        selected = session;
        if (session.GetPlaybackInfo().PlaybackStatus() == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing) break;
    }
    if (!selected) {std::cout << "null";return 0;}
    bool ok = true;
    if (action == L"toggle") ok = selected.TryTogglePlayPauseAsync().get();
    else if (action == L"pause") ok = selected.TryPauseAsync().get();
    else if (action == L"previous") ok = selected.TrySkipPreviousAsync().get();
    else if (action == L"next") ok = selected.TrySkipNextAsync().get();
    else if (action == L"seek" && argc == 4) {
        const double seconds = std::stod(argv[3]);
        if (!std::isfinite(seconds) || seconds < 0 || seconds > 86400) return 2;
        ok = selected.TryChangePlaybackPositionAsync(std::llround(seconds * 10000000)).get();
    } else if (action != L"state") return 2;
    if (!ok) return 3;
    auto track = selected.TryGetMediaPropertiesAsync().get();
    auto info = selected.GetPlaybackInfo();
    auto controls = info.Controls();
    auto timeline = selected.GetTimelineProperties();
    const bool playing = info.PlaybackStatus() == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;
    const double duration = timeline.EndTime().count()/1e7;
    double position = timeline.Position().count()/1e7;
    if (playing && timeline.LastUpdatedTime().time_since_epoch().count() > 0) {
        position += std::max(0.,(winrt::clock::now()-timeline.LastUpdatedTime()).count()/1e7);
    }
    JsonObject result;
    result.SetNamedValue(L"title",JsonValue::CreateStringValue(track.Title()));
    result.SetNamedValue(L"artist",JsonValue::CreateStringValue(track.Artist()));
    result.SetNamedValue(L"playing",JsonValue::CreateBooleanValue(playing));
    result.SetNamedValue(L"duration",JsonValue::CreateNumberValue(std::max(0.,duration)));
    result.SetNamedValue(L"position",JsonValue::CreateNumberValue(std::clamp(position,0.,std::max(0.,duration))));
    result.SetNamedValue(L"seek",JsonValue::CreateBooleanValue(duration>0 && controls.IsPlaybackPositionEnabled()));
    result.SetNamedValue(L"next",JsonValue::CreateBooleanValue(controls.IsNextEnabled()));
    result.SetNamedValue(L"previous",JsonValue::CreateBooleanValue(controls.IsPreviousEnabled()));
    result.SetNamedValue(L"toggle",JsonValue::CreateBooleanValue(controls.IsPlayPauseToggleEnabled()));
    std::cout << to_string(result.Stringify());
    return 0;
} catch (...) {return 1;}
