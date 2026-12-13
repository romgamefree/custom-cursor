import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  hooks: {
    'build:manifestGenerated': (_, manifest) => {
      if (manifest.action) manifest.action.default_title = '__MSG_extensionName__';
      if (manifest.browser_action) manifest.browser_action.default_title = '__MSG_extensionName__';
    },
  },
  manifest: {
    name: '__MSG_extensionName__',
    default_locale: 'en',
    version: '1.0.2',
    description: '__MSG_extensionDescription__',
    permissions: ['storage'],
    host_permissions: ['https://custom-cursor-4tf.pages.dev/*'],
    externally_connectable: {
      matches: [
        'https://custom-cursor-4tf.pages.dev/*',
      ],
    },
  },
});