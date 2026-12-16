# Apply saved search preferences as discovery defaults

[Оглавление ADR](README.md) · [Текущий контракт поиска](../api.md#параметры-поиска)

Discovery uses the current player's saved region, language and MMR bounds whenever the corresponding query parameter is omitted. A non-empty region or language and any provided numeric MMR bound (including zero) overrides only its own saved value; empty text parameters are treated as omitted. `mic_required` is enforced against the candidate profile's `has_microphone` field, and only an explicit `true` qualifies; `null` remains unknown and does not satisfy a requirement. This makes persisted search settings affect results while keeping one-off filters predictable. The profile capability is nullable so existing users are not silently classified as having or lacking a microphone.
