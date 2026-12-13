function resolveSiblingAppUrl(port: number): string {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    return `${protocol}//${window.location.hostname}:${port}`;
  }
  return `http://localhost:${port}`;
}

export const environment = {
  production: false,
  apiUrl: '/api',
  universeWebUrl: resolveSiblingAppUrl(4210),
  economyWebUrl: resolveSiblingAppUrl(4220),
  spaceWebUrl: resolveSiblingAppUrl(4240),
};
