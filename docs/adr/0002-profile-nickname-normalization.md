# Normalize player nicknames at the API boundary

[Оглавление ADR](README.md) · [Модель данных](../data-model.md#основные-правила)

The profile API trims leading and trailing whitespace from nicknames, rejects values that become empty, and preserves internal spaces. This matches the existing validation of message bodies and report reasons, prevents visually blank player cards, and requires no database migration; stored legacy values are not rewritten. The trade-off is that clients cannot preserve intentional whitespace at the edges of a nickname.
