// ------------------------------------------------------------------ boot
{
  const params = new URLSearchParams(location.search);
  if (params.get('render')) setupRender(params);
  else setupLive(params);
}
