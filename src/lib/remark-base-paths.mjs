export function remarkBasePaths({ base }) {
  return (tree) => {
    const walk = (node) => {
      if (typeof node.url === 'string' && node.url.startsWith('/') && !node.url.startsWith(`${base}/`)) {
        node.url = `${base}${node.url}`;
      }
      if (Array.isArray(node.attributes)) {
        for (const attr of node.attributes) {
          if (
            (attr.name === 'href' || attr.name === 'src') &&
            typeof attr.value === 'string' &&
            attr.value.startsWith('/') &&
            !attr.value.startsWith(`${base}/`)
          ) {
            attr.value = `${base}${attr.value}`;
          }
        }
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) walk(child);
      }
    };
    walk(tree);
  };
}
