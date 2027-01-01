import { BungieApiError, PlayerNotFoundError } from './bungie/client';

export interface LoadErrorMessage {
  title: string;
  detail: string;
}

/** Turns a load failure into a message the player can act on. */
export function describeLoadError(err: unknown): LoadErrorMessage {
  if (err instanceof PlayerNotFoundError) {
    return { title: "Couldn't find your Destiny 2 account", detail: err.message };
  }
  if (err instanceof BungieApiError) {
    switch (err.errorStatus) {
      case 'SystemDisabled':
        return {
          title: 'Bungie is down for maintenance',
          detail: 'The Bungie API is offline right now. Try again once maintenance is over.',
        };
      case 'ApiInvalidOrExpiredKey':
      case 'ApiKeyMissingFromRequest':
        return {
          title: 'The Bungie API key was rejected',
          detail: 'Check VITE_BUNGIE_API_KEY matches the key on your app at bungie.net/en/Application.',
        };
      case 'OriginHeaderDoesNotMatchKey':
        return {
          title: "The API key doesn't allow this site",
          detail: `Set your app's Origin Header at bungie.net/en/Application to ${window.location.origin} (or * while developing).`,
        };
      case 'DestinyAccountNotFound':
        return { title: "Couldn't find your Destiny 2 account", detail: err.message };
      case 'DestinyPrivacyRestriction':
        return {
          title: 'Your profile is private',
          detail: 'Bungie refused to share this profile. Check your privacy settings on bungie.net.',
        };
    }
    if (/Throttle/.test(err.errorStatus)) {
      return { title: 'Too many requests', detail: 'Bungie is rate-limiting requests. Wait a minute and refresh.' };
    }
    return { title: 'Bungie returned an error', detail: err.message || err.errorStatus };
  }
  if (err instanceof TypeError) {
    // fetch() rejects with a TypeError for network failures and blocked cross-origin requests alike.
    return {
      title: "Couldn't reach Bungie",
      detail: "Check your connection. If you're online, the API key's Origin Header may not allow this site.",
    };
  }
  return { title: 'Something went wrong', detail: err instanceof Error ? err.message : String(err) };
}
