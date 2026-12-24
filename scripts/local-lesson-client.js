(() => {
  if (!['127.0.0.1', 'localhost'].includes(location.hostname)) return;
  // Only this injected test fixture knows the demo routes.
  const transport = import(location.origin + '/cabinet/lesson-request.mjs').then(({createLessonRequest}) =>
    createLessonRequest(({resource, method, query, data}, options) => {
      const url = new URL('/__test/' + resource, location.origin);
      url.search = new URLSearchParams(query);
      return fetch(url, method === 'GET' ? options : {
        ...options, method, headers: {'Content-Type':'application/json'}, body: JSON.stringify(data)
      });
    })
  );
  window.ngeLessonRequest = async (...args) => (await transport)(...args);
  const sender = crypto.randomUUID();
  async function request(path, body) {
    const response = await fetch('/__test/' + path, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    if (!response.ok) throw new Error('Local test server HTTP ' + response.status);
    return response.json();
  }

  function channel(topic) {
    const handlers = new Map();
    const query = 'events?topic=' + encodeURIComponent(topic);
    let active = false;
    let timer;
    let cursor;
    return {
      on(type, { event }, handler) {
        handlers.set(event, handler);
        return this;
      },
      subscribe(status) {
        active = true;
        async function poll() {
          try {
            const batch = await request(query + (cursor === undefined ? '' : '&after=' + cursor));
            if (!active) return;
            if (cursor === undefined) {
              cursor = batch.last;
              status?.('SUBSCRIBED');
            }
            for (const [id, message] of batch.events) {
              cursor = id;
              if (message.sender !== sender) handlers.get(message.event)?.(message);
            }
          } catch {
            status?.('CHANNEL_ERROR');
          }
          if (active) timer = setTimeout(poll, 350);
        }
        poll();
        return this;
      },
      unsubscribe() { active = false; clearTimeout(timer); },
      send(message) { return request('events', { ...message, topic, sender }).catch(console.warn); }
    };
  }

  function submissions() {
    const params = new URLSearchParams();
    let search;
    return {
      select() { return this; },
      order() { return this; },
      eq(column, value) { params.set('room', value); return this; },
      or(filter) { search = filter.match(/student_role\.ilike\.%(.+)%$/)?.[1]; return this; },
      async limit(count) {
        params.set('limit', search ? 100 : count);
        try {
          let data = await request('submissions?' + params);
          if (search) {
            const term = search.toLowerCase();
            data = data.filter(row => [row.room_id, row.student_role].some(value => value.toLowerCase().includes(term)));
          }
          return { data: data.slice(0, count), error: null };
        } catch (error) {
          return { data: [], error };
        }
      },
      insert(row) { return request('submissions', row); }
    };
  }

  function state() {
    const params = new URLSearchParams();
    let reset = false;
    async function execute(count) {
      params.set('limit', count);
      try {
        const data = reset ? await request('state-reset', Object.fromEntries(params)) : await request('state?' + params);
        return { data, error: null };
      } catch (error) {
        return { data: null, error };
      }
    }
    return {
      select() { return this; },
      order() { return this; },
      eq(column, value) { params.set(column, value); return this; },
      limit: execute,
      async maybeSingle() {
        const { data, error } = await execute(1);
        return { data: data?.[0] ?? null, error };
      },
      then(resolve, reject) { return execute(200).then(resolve, reject); },
      delete() { reset = true; return this; },
      upsert(row) { return request('state', row); }
    };
  }

  window.localLessonClient = {
    createClient: () => ({ channel, from: table => table === 'lab_state' ? state() : submissions() }),
    login: password => request('login', { password }),
    cabinet: () => request('cabinet'),
    logout: () => request('logout', {}),
    premium: password => request('premium', { password }),
    premiumLogout: () => request('premium-logout', {}),
    resume(role) {
      const next = new URLSearchParams(location.search).get('next');
      if (!next) return null;
      const url = URL.parse(next, location.origin);
      if (!url || url.origin !== location.origin) return null;
      if (role === 'teacher' && /^\/cabinet\/teacher(?:-lab|-live)?(?:\.html)?$/.test(url.pathname)) return url.href;
      if (role === 'student' && url.pathname.startsWith('/lingua-boost-lab/') &&
          url.searchParams.get('role') === role && url.searchParams.has('sync')) return url.href;
      return null;
    }
  };
})();
