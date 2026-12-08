/**
 * Shared project governance math and chronological tenure overlap utilities.
 * Used identically by the Express API (/server/src.js) and React client (/client/src/App.jsx).
 */

export function parseTimestampMs(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const ms = Date.parse(String(value));
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Normalizes a member's active stint(s) on a project into [{ start, end }] millisecond ranges.
 */
export function getMemberIntervals(member, projectEndedAt = null, fallbackNow = Date.now()) {
  const endCap = parseTimestampMs(projectEndedAt) ?? fallbackNow;
  if (Array.isArray(member?.stints) && member.stints.length) {
    return member.stints
      .map(s => {
        const start = parseTimestampMs(s.joinedAt ?? s.joined_at);
        const rawEnd = parseTimestampMs(s.leftAt ?? s.left_at);
        if (start === null) return null;
        const end = rawEnd !== null ? Math.min(rawEnd, endCap) : endCap;
        return { start, end: Math.max(start, end) };
      })
      .filter(Boolean);
  }
  const start = parseTimestampMs(member?.joinedAt ?? member?.joined_at);
  if (start === null) return [];
  const rawEnd = parseTimestampMs(member?.leftAt ?? member?.left_at);
  const end = rawEnd !== null ? (parseTimestampMs(projectEndedAt) !== null ? Math.min(rawEnd, endCap) : rawEnd) : endCap;
  return [{ start, end: Math.max(start, end) }];
}

/**
 * Computes whether two project members' tenures strictly intersected (worked together).
 * Returns { overlaps, overlapStart, overlapEnd, durationMs }.
 * Touching at a single instant (A leaves at 10:00:00, B joins at 10:00:00) does NOT count as overlap.
 */
export function computeTenureOverlap(memberA, memberB, projectEndedAt = null, fallbackNow = Date.now()) {
  const intervalsA = getMemberIntervals(memberA, projectEndedAt, fallbackNow);
  const intervalsB = getMemberIntervals(memberB, projectEndedAt, fallbackNow);
  if (!intervalsA.length || !intervalsB.length) {
    return { overlaps: false, overlapStart: null, overlapEnd: null, durationMs: 0 };
  }

  let earliestStart = null;
  let latestEnd = null;
  let totalDuration = 0;

  for (const a of intervalsA) {
    for (const b of intervalsB) {
      const s = Math.max(a.start, b.start);
      const e = Math.min(a.end, b.end);
      if (e > s) {
        totalDuration += e - s;
        if (earliestStart === null || s < earliestStart) earliestStart = s;
        if (latestEnd === null || e > latestEnd) latestEnd = e;
      }
    }
  }

  if (totalDuration <= 0 || earliestStart === null || latestEnd === null) {
    return { overlaps: false, overlapStart: null, overlapEnd: null, durationMs: 0 };
  }

  return {
    overlaps: true,
    overlapStart: new Date(earliestStart).toISOString(),
    overlapEnd: new Date(latestEnd).toISOString(),
    durationMs: totalDuration
  };
}

export function tenuresOverlap(memberA, memberB, projectEndedAt = null, fallbackNow = Date.now()) {
  return computeTenureOverlap(memberA, memberB, projectEndedAt, fallbackNow).overlaps;
}

/**
 * Splits a project's other members into chronologically sorted `ratable` (overlapped AND shared
 * stint has ended) and `nonOverlapping` (never worked together) plus `stillActiveTogether`.
 */
export function classifyRatingTargets(rater, allMembers = [], projectStatus = 'active', projectEndedAt = null, fallbackNow = Date.now()) {
  const projectClosed = projectStatus === 'completed' || projectStatus === 'dissolved';
  const raterId = rater?.id ?? rater?.profile_id;
  const raterLeft = parseTimestampMs(rater?.leftAt ?? rater?.left_at) !== null;

  const ratable = [];
  const nonOverlapping = [];
  const stillActiveTogether = [];

  for (const m of allMembers || []) {
    const mid = m?.id ?? m?.profile_id;
    if (!mid || mid === raterId) continue;
    const targetLeft = parseTimestampMs(m?.leftAt ?? m?.left_at) !== null;
    const overlap = computeTenureOverlap(rater, m, projectClosed ? projectEndedAt : null, fallbackNow);
    const enriched = {
      ...m,
      joinedAt: m.joinedAt ?? m.joined_at ?? null,
      leftAt: m.leftAt ?? m.left_at ?? null,
      leftReason: m.leftReason ?? m.left_reason ?? null,
      overlapStart: overlap.overlapStart,
      overlapEnd: overlap.overlapEnd,
      overlapDurationMs: overlap.durationMs
    };

    if (!overlap.overlaps) {
      nonOverlapping.push(enriched);
    } else if (projectClosed || raterLeft || targetLeft) {
      ratable.push(enriched);
    } else {
      stillActiveTogether.push(enriched);
    }
  }

  const chronoSort = (a, b) => {
    const sa = parseTimestampMs(a.overlapStart ?? a.joinedAt) ?? 0;
    const sb = parseTimestampMs(b.overlapStart ?? b.joinedAt) ?? 0;
    if (sa !== sb) return sa - sb;
    const ea = parseTimestampMs(a.overlapEnd ?? a.leftAt) ?? Number.MAX_SAFE_INTEGER;
    const eb = parseTimestampMs(b.overlapEnd ?? b.leftAt) ?? Number.MAX_SAFE_INTEGER;
    if (ea !== eb) return ea - eb;
    return String(a.username || '').localeCompare(String(b.username || ''));
  };

  ratable.sort(chronoSort);
  nonOverlapping.sort(chronoSort);
  stillActiveTogether.sort(chronoSort);

  return { ratable, nonOverlapping, stillActiveTogether };
}

/**
 * Exact 3/5 (60%) team majority math for kicking a member.
 * A member cannot vote on their own removal, so eligible voters = totalMembers - 1.
 * Threshold: yes * 5 >= totalMembers * 3  <=>  yes >= Math.ceil((3 * totalMembers) / 5).
 * Requires at least 3 active members (for N=2, 2 votes needed > 1 eligible voter).
 */
export function kickVoteThreshold(totalActiveMembers) {
  const total = Math.max(0, Math.floor(Number(totalActiveMembers) || 0));
  const eligibleVoters = Math.max(0, total - 1);
  const needed = Math.ceil((total * 3) / 5);
  const possible = total >= 3 && needed <= eligibleVoters;
  return { total, eligibleVoters, needed, possible };
}

export function evaluateKickTally(votesMap = {}, activeMemberIds = [], targetId = '') {
  const eligibleIds = (activeMemberIds || []).filter(id => id && id !== targetId);
  const eligibleSet = new Set(eligibleIds);
  const { total, eligibleVoters, needed, possible } = kickVoteThreshold(activeMemberIds.length);

  let yes = 0;
  let no = 0;
  const activeVotes = {};
  for (const [voterId, approve] of Object.entries(votesMap || {})) {
    if (!eligibleSet.has(voterId)) continue;
    activeVotes[voterId] = Boolean(approve);
    if (approve) yes += 1;
    else no += 1;
  }
  const voted = yes + no;

  let outcome = 'pending';
  if (!possible) {
    outcome = 'impossible';
  } else if (yes * 5 >= total * 3 && yes >= needed) {
    outcome = 'passed';
  } else if (voted >= eligibleVoters && yes < needed) {
    outcome = 'rejected';
  }

  return {
    outcome,
    yes,
    no,
    voted,
    total,
    eligibleVoters,
    needed,
    possible,
    votes: activeVotes,
    percent: total > 0 ? Math.round((yes / total) * 100) : 0
  };
}

/**
 * Unanimous finish / dissolve vote evaluation across all current active members.
 * Project closes only when EVERY active member votes for the same closure mode ('completed' or 'dissolved').
 */
export function evaluateCloseVotes(votesByVoter = {}, activeMemberIds = []) {
  const memberSet = new Set(activeMemberIds || []);
  const total = memberSet.size;
  const completedVoters = [];
  const dissolvedVoters = [];
  const activeVotes = {};

  for (const [voterId, mode] of Object.entries(votesByVoter || {})) {
    if (!memberSet.has(voterId)) continue;
    if (mode === 'completed') {
      completedVoters.push(voterId);
      activeVotes[voterId] = 'completed';
    } else if (mode === 'dissolved') {
      dissolvedVoters.push(voterId);
      activeVotes[voterId] = 'dissolved';
    }
  }

  let closedMode = null;
  if (total > 0 && completedVoters.length === total) closedMode = 'completed';
  else if (total > 0 && dissolvedVoters.length === total) closedMode = 'dissolved';

  return {
    total,
    needed: total,
    completedCount: completedVoters.length,
    dissolvedCount: dissolvedVoters.length,
    completedVoters,
    dissolvedVoters,
    votes: activeVotes,
    closedMode
  };
}

export function formatOverlapDuration(ms) {
  const n = Number(ms || 0);
  if (!Number.isFinite(n) || n <= 0) return 'No overlap';
  const mins = Math.floor(n / 60000);
  if (mins < 1) return '< 1 min together';
  if (mins < 60) return `${mins} min together`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60 ? `${mins % 60}m ` : ''}together`;
  const days = Math.floor(hrs / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} together`;
}

/**
 * Users stay labeled as "Newcomer" with hidden public ratings until they have
 * received teammate ratings from at least 3 distinct projects.
 * Internally, the server still uses their self-assessed rating as their real rating.
 */
export const MIN_RATED_PROJECTS_FOR_PUBLIC_RATING = 3;

export function getRatedProjectsCount(profile) {
  if (!profile) return 0;
  if (profile.ratedProjectsCount !== undefined && profile.ratedProjectsCount !== null) {
    const n = Number(profile.ratedProjectsCount);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  }
  const fallback = Number(profile.completedProjects || 0);
  return Number.isFinite(fallback) && fallback >= 0 ? Math.floor(fallback) : 0;
}

export function isRatingPublic(profile) {
  if (!profile) return false;
  if (typeof profile.ratingVisible === 'boolean') return profile.ratingVisible;
  if (typeof profile.isNewcomer === 'boolean') return !profile.isNewcomer;
  return getRatedProjectsCount(profile) >= MIN_RATED_PROJECTS_FOR_PUBLIC_RATING;
}

export function isNewcomerProfile(profile) {
  return !isRatingPublic(profile);
}

/**
 * Redacts private self-assessed ratings before sending a profile to another user.
 * - For the viewer's own profile (id === viewerId): preserves skills[].selfRating and selfAssessedRating.
 * - For any other user: strips skills[].selfRating completely; hides numeric rating when ratedProjectsCount < 3.
 */
export function redactProfileForViewer(profile, viewerId = null) {
  if (!profile) return null;
  const isSelf = Boolean(viewerId && profile.id === viewerId);
  const visible = isRatingPublic(profile);
  const ratedCount = getRatedProjectsCount(profile);

  if (isSelf) {
    return {
      ...profile,
      ratedProjectsCount: ratedCount,
      ratingVisible: visible,
      isNewcomer: !visible
    };
  }

  const copy = { ...profile };
  delete copy.selfAssessedRating;
  delete copy.email;
  delete copy.avatar_visibility;
  delete copy.allowedViewerIds;
  delete copy.allowedViewers;
  delete copy._rawAvatarPath;

  return {
    ...copy,
    avatar_url: profile.avatar_url || null,
    rating: visible && Number.isFinite(Number(profile.rating)) && Number(profile.rating) > 0
      ? Number(profile.rating)
      : null,
    ratingSource: visible ? 'teammates' : 'newcomer',
    ratingVisible: visible,
    isNewcomer: !visible,
    ratedProjectsCount: visible ? ratedCount : null,
    skills: Array.isArray(profile.skills)
      ? profile.skills.filter(s => s && s.role).map(s => ({ role: s.role }))
      : []
  };
}

/**
 * Redacts a computed teamProfile for public viewing:
 * - avgRating averages ONLY members whose rating is public (>= 3 rated projects); null if none.
 * - strips self-assessed skill star counts (maxRating, minRating, avgRating, coveredMaxRating, holder.selfRating).
 */
export function redactTeamProfileForViewer(teamProfile, rawMembers = []) {
  if (!teamProfile) return null;
  const membersList = Array.isArray(rawMembers) ? rawMembers.filter(Boolean) : [];
  const memberById = new Map(membersList.map(m => [m.id, m]));

  const publicRatings = membersList
    .filter(m => isRatingPublic(m) && Number.isFinite(Number(m.rating)) && Number(m.rating) > 0)
    .map(m => Number(m.rating));
  const ratedMemberCount = publicRatings.length;
  const newcomerCount = membersList.filter(m => isNewcomerProfile(m)).length;
  const publicAvg = ratedMemberCount > 0
    ? Number((publicRatings.reduce((s, n) => s + n, 0) / ratedMemberCount).toFixed(2))
    : null;

  const stripOffered = item => ({
    role: item.role,
    count: item.count ?? (Array.isArray(item.holders) ? item.holders.length : 1),
    holders: Array.isArray(item.holders)
      ? item.holders.map(h => {
          const full = memberById.get(h.id);
          return {
            id: h.id,
            username: h.username || full?.username || 'Member',
            isNewcomer: full ? isNewcomerProfile(full) : Boolean(h.isNewcomer)
          };
        })
      : []
  });

  const stripFulfilled = item => ({
    role: item.role,
    minRating: item.minRating,
    requestedBy: item.requestedBy || [],
    count: item.count ?? (Array.isArray(item.requestedBy) ? item.requestedBy.length : 1)
  });

  return {
    ...teamProfile,
    avgRating: publicAvg,
    ratedMemberCount,
    newcomerCount,
    offeredRoles: Array.isArray(teamProfile.offeredRoles)
      ? teamProfile.offeredRoles.map(stripOffered)
      : [],
    fulfilledRequiredRoles: Array.isArray(teamProfile.fulfilledRequiredRoles)
      ? teamProfile.fulfilledRequiredRoles.map(stripFulfilled)
      : [],
    fulfilledOptionalRoles: Array.isArray(teamProfile.fulfilledOptionalRoles)
      ? teamProfile.fulfilledOptionalRoles.map(stripFulfilled)
      : [],
    allRequiredRoles: Array.isArray(teamProfile.allRequiredRoles)
      ? teamProfile.allRequiredRoles.map(stripFulfilled)
      : []
  };
}

/**
 * Redacts teammate skill ratings from a team match breakdown while keeping
 * the requesting user's own `userRating` and requested `minRating` values.
 */
export function redactTeamMatchForViewer(match) {
  if (!match) return null;
  const stripOfferedHit = r => ({ role: r.role, neededMin: r.neededMin });
  return {
    ...match,
    matchedOfferedRequired: Array.isArray(match.matchedOfferedRequired)
      ? match.matchedOfferedRequired.map(stripOfferedHit)
      : [],
    matchedOfferedOptional: Array.isArray(match.matchedOfferedOptional)
      ? match.matchedOfferedOptional.map(stripOfferedHit)
      : []
  };
}

