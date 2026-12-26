/** @module workmedia/automation — only an owner heartbeat may collect a live request. */
function run({ operation, input, state, runId }) {
  const now = Date.now();
  const fail = error => ({output:{error}});
  const live = (state?.views || []).filter(view => view.until > now);
  if (live.length > 1) return fail('ambiguous view');
  const token = live[0]?.token;
  const request = token && state.request?.token === token && state.request.expires > now ? state.request : undefined;
  const response = token && state.response?.output?.token === token && state.response.until > now ? state.response : undefined;
  if (operation === 'register') {
    if (!input?.token || typeof input.token !== 'string' || input.token.length > 128) return fail('invalid token');
    if (token && input.token !== token) return fail('busy');
    const view = {token:input.token,until:now + 6000};
    return {state:{views:[view],request,response},output:{...view,request}};
  }
  if (!token) return fail('no active view');
  if (operation === 'leave' || operation === 'ack') {
    if (input?.token !== token) return fail('stale view');
    if (operation === 'leave') return {state:{views:[]},output:{ok:true}};
    if (!request || input.ticket !== request.ticket || !input.result) return fail('expired');
    const reply = {id:request.ticket,until:now + 30000,output:{...input.result,token}};
    return {state:{views:live,response:reply},output:{ok:true}};
  }
  if (typeof input !== 'string') return fail('invalid input');
  let args;
  try { args = input === '' ? {token} : JSON.parse(input); } catch { return fail('invalid input'); }
  if (args?.token !== token) return fail('stale view');
  if (input === '' && operation !== 'status') return {output:{token}};
  const time = n => Number.isFinite(n) && n >= 0;
  const text = (s,max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
  const valid = {
    status:[], play:[], pause:[], seek:[time(args.seconds)],
    play_range:[time(args.start),time(args.end) && args.end > args.start],
    set_speed:[time(args.speed) && args.speed >= 0.25 && args.speed <= 4],
    capture_frame:[], load_subtitles:[], list_markers:[],
    read_subtitles:[Number.isSafeInteger(args.offset) && args.offset >= 0],
    add_marker:[time(args.seconds),text(args.label,80)], remove_marker:[text(args.id,64)]
  }[operation];
  if (!Array.isArray(valid) || !valid.every(Boolean) || (operation !== 'status' && !text(args.revision,128)) ||
    Object.keys(args).length !== (operation === 'status' ? 1 : 2 + valid.length)) return fail('invalid input');
  if (request) return fail('busy');
  const next = {ticket:runId,token,operation,args,expires:now + 15000};
  return {state:{views:live,request:next,response},output:{awaitEditor:runId,token}};
}
