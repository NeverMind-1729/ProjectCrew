/**
 * Shared team role aggregation and matchmaking engine.
 * Used identically by the Express API (/server/src.js) and React client (/client/src/App.jsx).
 */

export function clampStars(value, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 1 && n <= 5 ? n : fallback;
}

const roleKey = item =>
  String(typeof item === 'string' ? item : item?.role || '')
    .trim()
    .toLowerCase();

const roleLabel = item =>
  String(typeof item === 'string' ? item : item?.role || '').trim();

/**
 * Returns overlapping role names (case-insensitive), ignoring skill level completely.
 */
export function listRoleOverlap(listA, listB) {
  if (!Array.isArray(listA) || !listA.length || !Array.isArray(listB) || !listB.length) {
    return [];
  }
  const setA = new Set(listA.map(roleKey).filter(Boolean));
  const seen = new Set();
  const hits = [];
  for (const item of listB) {
    const key = roleKey(item);
    if (key && setA.has(key) && !seen.has(key)) {
      seen.add(key);
      hits.push(roleLabel(item));
    }
  }
  return hits;
}

export function hasRoleOverlap(listA, listB) {
  return listRoleOverlap(listA, listB).length > 0;
}

/**
 * Combines all active team members' skills, required roles, optional roles,
 * and prohibited roles into a unified Team Profile.
 *
 * Precedence:
 *   1. Prohibited roles = union of all members' prohibited roles (always wins on conflict).
 *   2. Offered roles = union of all members' skills (tracks highest, average, and holders).
 *   3. Required roles = union of all members' required roles using strictest minRating
 *      (excluding prohibited roles), split into open `requiredRoles` and already-covered `fulfilledRequiredRoles`.
 *   4. Optional roles = union of all members' optional roles using strictest minRating
 *      (excluding prohibited and open required roles), split into open `optionalRoles` and `fulfilledOptionalRoles`.
 */
export function computeTeamProfile(members = []) {
  const activeMembers = Array.isArray(members) ? members.filter(Boolean) : [];

  // 1. Offered roles (union of all member skills)
  const offeredMap = new Map();
  for (const member of activeMembers) {
    for (const s of member.skills || []) {
      const name = roleLabel(s);
      const key = name.toLowerCase();
      if (!key) continue;
      const rating = clampStars(s.selfRating, 3);
      const entry = offeredMap.get(key) || {
        role: name,
        maxRating: rating,
        minRating: rating,
        totalRating: 0,
        count: 0,
        holders: []
      };
      if (rating > entry.maxRating) entry.maxRating = rating;
      if (rating < entry.minRating) entry.minRating = rating;
      entry.totalRating += rating;
      entry.count += 1;
      entry.holders.push({
        id: member.id,
        username: member.username || 'Member',
        selfRating: rating
      });
      offeredMap.set(key, entry);
    }
  }

  const offeredRoles = [...offeredMap.values()]
    .map(({ totalRating, ...rest }) => ({
      ...rest,
      avgRating: Number((totalRating / Math.max(1, rest.count)).toFixed(2)),
      holders: rest.holders.sort((a, b) => b.selfRating - a.selfRating || a.username.localeCompare(b.username))
    }))
    .sort((a, b) => b.maxRating - a.maxRating || b.count - a.count || a.role.localeCompare(b.role));

  // 2. Prohibited roles (union of all member prohibited roles)
  const prohibitedMap = new Map();
  for (const member of activeMembers) {
    for (const raw of member.prohibitedRoles || []) {
      const name = roleLabel(raw);
      const key = name.toLowerCase();
      if (!key) continue;
      const entry = prohibitedMap.get(key) || { role: name, by: [] };
      const uname = member.username || 'Member';
      if (!entry.by.includes(uname)) entry.by.push(uname);
      prohibitedMap.set(key, entry);
    }
  }
  const prohibitedDetails = [...prohibitedMap.values()]
    .map(item => ({ role: item.role, count: item.by.length, by: item.by }))
    .sort((a, b) => a.role.localeCompare(b.role));
  const prohibitedRoles = prohibitedDetails.map(item => item.role);

  // 3. Required roles (union of all member requirements, strictest minRating, prohibited wins)
  const reqMap = new Map();
  for (const member of activeMembers) {
    for (const r of member.requirements || []) {
      const name = roleLabel(r);
      const key = name.toLowerCase();
      if (!key || prohibitedMap.has(key)) continue;
      const minRating = clampStars(r.minRating, 1);
      const entry = reqMap.get(key) || { role: name, minRating, requestedBy: [] };
      if (minRating > entry.minRating) entry.minRating = minRating;
      const uname = member.username || 'Member';
      if (!entry.requestedBy.includes(uname)) entry.requestedBy.push(uname);
      reqMap.set(key, entry);
    }
  }

  const requiredRoles = [];
  const fulfilledRequiredRoles = [];
  for (const [key, item] of reqMap.entries()) {
    const offered = offeredMap.get(key);
    const enriched = {
      role: item.role,
      minRating: item.minRating,
      requestedBy: item.requestedBy,
      count: item.requestedBy.length
    };
    if (offered && offered.maxRating >= item.minRating) {
      fulfilledRequiredRoles.push({ ...enriched, coveredMaxRating: offered.maxRating });
    } else {
      requiredRoles.push(enriched);
    }
  }
  requiredRoles.sort((a, b) => b.count - a.count || b.minRating - a.minRating || a.role.localeCompare(b.role));
  fulfilledRequiredRoles.sort((a, b) => a.role.localeCompare(b.role));

  // 4. Optional roles (union of all member optional requirements, strictest minRating, excludes prohibited & open required)
  const openReqKeys = new Set(requiredRoles.map(r => r.role.toLowerCase()));
  const optMap = new Map();
  for (const member of activeMembers) {
    for (const r of member.optionalRequirements || []) {
      const name = roleLabel(r);
      const key = name.toLowerCase();
      if (!key || prohibitedMap.has(key) || openReqKeys.has(key)) continue;
      const minRating = clampStars(r.minRating, 1);
      const entry = optMap.get(key) || { role: name, minRating, requestedBy: [] };
      if (minRating > entry.minRating) entry.minRating = minRating;
      const uname = member.username || 'Member';
      if (!entry.requestedBy.includes(uname)) entry.requestedBy.push(uname);
      optMap.set(key, entry);
    }
  }

  const optionalRoles = [];
  const fulfilledOptionalRoles = [];
  for (const [key, item] of optMap.entries()) {
    const offered = offeredMap.get(key);
    const enriched = {
      role: item.role,
      minRating: item.minRating,
      requestedBy: item.requestedBy,
      count: item.requestedBy.length
    };
    if (offered && offered.maxRating >= item.minRating) {
      fulfilledOptionalRoles.push({ ...enriched, coveredMaxRating: offered.maxRating });
    } else {
      optionalRoles.push(enriched);
    }
  }
  optionalRoles.sort((a, b) => b.count - a.count || b.minRating - a.minRating || a.role.localeCompare(b.role));
  fulfilledOptionalRoles.sort((a, b) => a.role.localeCompare(b.role));

  // Aggregate rating & completed projects
  const rated = activeMembers
    .map(m => {
      const n = Number(m.rating);
      if (Number.isFinite(n) && n > 0) return n;
      if (m.skills?.length) {
        return m.skills.reduce((s, x) => s + clampStars(x.selfRating, 3), 0) / m.skills.length;
      }
      return 0;
    })
    .filter(n => n > 0);

  const avgRating = rated.length
    ? Number((rated.reduce((sum, n) => sum + n, 0) / rated.length).toFixed(2))
    : 0;
  const totalCompletedProjects = activeMembers.reduce(
    (sum, m) => sum + Number(m.completedProjects || 0),
    0
  );

  return {
    memberCount: activeMembers.length,
    avgRating,
    totalCompletedProjects,
    offeredRoles,
    requiredRoles,
    fulfilledRequiredRoles,
    allRequiredRoles: [...requiredRoles, ...fulfilledRequiredRoles],
    optionalRoles,
    fulfilledOptionalRoles,
    prohibitedRoles,
    prohibitedDetails
  };
}

/**
 * Evaluates whether a candidate user should receive a team as a recommendation.
 *
 * Hard exclusions (all ignore skill level / star rating):
 *  1. Candidate holds ANY role in team.prohibitedRoles.
 *  2. Candidate prohibits ANY role in team.requiredRoles (or team.allRequiredRoles).
 *  3. Candidate prohibits ANY role in team.offeredRoles.
 *
 * Positive mutual-fit requirements (both required):
 *  4. Candidate is looking for (required OR optional) at least ONE role offered by the team
 *     where team's maxRating >= candidate's minRating.
 *  5. Candidate holds at least ONE role that is required OR optional for the team
 *     where candidate's selfRating >= team's minRating.
 */
export function evaluateTeamMatch(candidate, teamProfile) {
  if (!candidate || !teamProfile) {
    return { eligible: false, reason: 'invalid' };
  }

  const userSkills = Array.isArray(candidate.skills) ? candidate.skills : [];
  const userRequired = Array.isArray(candidate.requirements) ? candidate.requirements : [];
  const userOptional = Array.isArray(candidate.optionalRequirements) ? candidate.optionalRequirements : [];
  const userProhibited = Array.isArray(candidate.prohibitedRoles) ? candidate.prohibitedRoles : [];

  const offered = Array.isArray(teamProfile.offeredRoles) ? teamProfile.offeredRoles : [];
  const teamReq = Array.isArray(teamProfile.requiredRoles) ? teamProfile.requiredRoles : [];
  const teamAllReq = Array.isArray(teamProfile.allRequiredRoles) ? teamProfile.allRequiredRoles : teamReq;
  const teamOpt = Array.isArray(teamProfile.optionalRoles) ? teamProfile.optionalRoles : [];
  const teamProhibited = Array.isArray(teamProfile.prohibitedRoles) ? teamProfile.prohibitedRoles : [];

  // 1. User holds a role prohibited by the team (regardless of skill level)
  const teamBlocksUser = listRoleOverlap(teamProhibited, userSkills);
  if (teamBlocksUser.length) {
    return {
      eligible: false,
      reason: 'team_prohibits_user_role',
      conflicts: teamBlocksUser
    };
  }

  // 2. User prohibits a role required by the team (regardless of skill level)
  const userBlocksTeamReq = listRoleOverlap(userProhibited, teamAllReq);
  if (userBlocksTeamReq.length) {
    return {
      eligible: false,
      reason: 'user_prohibits_team_required',
      conflicts: userBlocksTeamReq
    };
  }

  // 3. User prohibits a role offered by the team (regardless of skill level)
  const userBlocksTeamOffered = listRoleOverlap(userProhibited, offered);
  if (userBlocksTeamOffered.length) {
    return {
      eligible: false,
      reason: 'user_prohibits_team_offered',
      conflicts: userBlocksTeamOffered
    };
  }

  // 4. User is looking for at least one role offered by the team (meeting minRating)
  const offeredByKey = new Map(offered.map(o => [o.role.toLowerCase(), o]));
  const matchedOfferedRequired = [];
  for (const need of userRequired) {
    const key = roleKey(need);
    const hit = offeredByKey.get(key);
    const minNeeded = clampStars(need.minRating, 1);
    if (hit && clampStars(hit.maxRating, 1) >= minNeeded) {
      matchedOfferedRequired.push({
        role: hit.role,
        neededMin: minNeeded,
        teamMaxRating: hit.maxRating
      });
    }
  }
  const matchedOfferedOptional = [];
  for (const need of userOptional) {
    const key = roleKey(need);
    const hit = offeredByKey.get(key);
    const minNeeded = clampStars(need.minRating, 1);
    if (hit && clampStars(hit.maxRating, 1) >= minNeeded) {
      matchedOfferedOptional.push({
        role: hit.role,
        neededMin: minNeeded,
        teamMaxRating: hit.maxRating
      });
    }
  }

  if (matchedOfferedRequired.length + matchedOfferedOptional.length === 0) {
    return {
      eligible: false,
      reason: 'no_offered_role_match',
      conflicts: []
    };
  }

  // 5. User has at least one role required OR optional by the team (meeting minRating)
  const userSkillByKey = new Map(
    userSkills.map(s => [roleKey(s), { role: roleLabel(s), selfRating: clampStars(s.selfRating, 3) }])
  );
  const matchedTeamRequired = [];
  for (const req of teamReq) {
    const key = roleKey(req);
    const skill = userSkillByKey.get(key);
    const minNeeded = clampStars(req.minRating, 1);
    if (skill && skill.selfRating >= minNeeded) {
      matchedTeamRequired.push({
        role: req.role,
        teamMin: minNeeded,
        userRating: skill.selfRating
      });
    }
  }
  const matchedTeamOptional = [];
  for (const opt of teamOpt) {
    const key = roleKey(opt);
    const skill = userSkillByKey.get(key);
    const minNeeded = clampStars(opt.minRating, 1);
    if (skill && skill.selfRating >= minNeeded) {
      matchedTeamOptional.push({
        role: opt.role,
        teamMin: minNeeded,
        userRating: skill.selfRating
      });
    }
  }

  if (matchedTeamRequired.length + matchedTeamOptional.length === 0) {
    return {
      eligible: false,
      reason: 'no_needed_role_match',
      conflicts: []
    };
  }

  const fillsRequired = matchedTeamRequired.length > 0;
  return {
    eligible: true,
    reason: 'matched',
    fillsRequired,
    matchedTeamRequired,
    matchedTeamOptional,
    matchedOfferedRequired,
    matchedOfferedOptional,
    totalMatchedOffered: matchedOfferedRequired.length + matchedOfferedOptional.length,
    totalMatchedNeeded: matchedTeamRequired.length + matchedTeamOptional.length
  };
}

export function compareTeamSuggestions(a, b) {
  const ma = a.match || {};
  const mb = b.match || {};
  const fa = ma.fillsRequired ? 1 : 0;
  const fb = mb.fillsRequired ? 1 : 0;
  if (fb !== fa) return fb - fa;
  const reqDiff = (mb.matchedTeamRequired?.length || 0) - (ma.matchedTeamRequired?.length || 0);
  if (reqDiff !== 0) return reqDiff;
  const offReqDiff = (mb.matchedOfferedRequired?.length || 0) - (ma.matchedOfferedRequired?.length || 0);
  if (offReqDiff !== 0) return offReqDiff;
  const optDiff =
    ((mb.matchedTeamOptional?.length || 0) + (mb.matchedOfferedOptional?.length || 0)) -
    ((ma.matchedTeamOptional?.length || 0) + (ma.matchedOfferedOptional?.length || 0));
  if (optDiff !== 0) return optDiff;
  const ratingDiff = Number(b.teamProfile?.avgRating || 0) - Number(a.teamProfile?.avgRating || 0);
  if (ratingDiff !== 0) return ratingDiff;
  return (b.teamProfile?.memberCount || 0) - (a.teamProfile?.memberCount || 0);
}
