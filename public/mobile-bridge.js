(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // node_modules/@capacitor/core/dist/index.js
  var ExceptionCode, CapacitorException, getPlatformId, createCapacitor, initCapacitorGlobal, Capacitor, registerPlugin, WebPlugin, encode, decode, CapacitorCookiesPluginWeb, CapacitorCookies, readBlobAsBase64, normalizeHttpHeaders, buildUrlParams, buildRequestInit, CapacitorHttpPluginWeb, CapacitorHttp, SystemBarsStyle, SystemBarType, SystemBarsPluginWeb, SystemBars;
  var init_dist = __esm({
    "node_modules/@capacitor/core/dist/index.js"() {
      (function(ExceptionCode2) {
        ExceptionCode2["Unimplemented"] = "UNIMPLEMENTED";
        ExceptionCode2["Unavailable"] = "UNAVAILABLE";
      })(ExceptionCode || (ExceptionCode = {}));
      CapacitorException = class extends Error {
        constructor(message, code, data) {
          super(message);
          this.message = message;
          this.code = code;
          this.data = data;
        }
      };
      getPlatformId = (win) => {
        var _a, _b;
        if (win === null || win === void 0 ? void 0 : win.androidBridge) {
          return "android";
        } else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) {
          return "ios";
        } else {
          return "web";
        }
      };
      createCapacitor = (win) => {
        const capCustomPlatform = win.CapacitorCustomPlatform || null;
        const cap = win.Capacitor || {};
        const Plugins = cap.Plugins = cap.Plugins || {};
        const getPlatform = () => {
          return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
        };
        const isNativePlatform = () => getPlatform() !== "web";
        const isPluginAvailable = (pluginName) => {
          const plugin = registeredPlugins.get(pluginName);
          if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) {
            return true;
          }
          if (getPluginHeader(pluginName)) {
            return true;
          }
          return false;
        };
        const getPluginHeader = (pluginName) => {
          var _a;
          return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
        };
        const handleError = (err) => win.console.error(err);
        const registeredPlugins = /* @__PURE__ */ new Map();
        const registerPlugin2 = (pluginName, jsImplementations = {}) => {
          const registeredPlugin = registeredPlugins.get(pluginName);
          if (registeredPlugin) {
            console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
            return registeredPlugin.proxy;
          }
          const platform = getPlatform();
          const pluginHeader = getPluginHeader(pluginName);
          let jsImplementation;
          const loadPluginImplementation = async () => {
            if (!jsImplementation && platform in jsImplementations) {
              jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
            } else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) {
              jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
            }
            return jsImplementation;
          };
          const createPluginMethod = (impl, prop) => {
            var _a, _b;
            if (pluginHeader) {
              const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
              if (methodHeader) {
                if (methodHeader.rtype === "promise") {
                  return (options) => cap.nativePromise(pluginName, prop.toString(), options);
                } else {
                  return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
                }
              } else if (impl) {
                return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
              }
            } else if (impl) {
              return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
            } else {
              throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
            }
          };
          const createPluginMethodWrapper = (prop) => {
            let remove;
            const wrapper = (...args) => {
              const p = loadPluginImplementation().then((impl) => {
                const fn = createPluginMethod(impl, prop);
                if (fn) {
                  const p2 = fn(...args);
                  remove = p2 === null || p2 === void 0 ? void 0 : p2.remove;
                  return p2;
                } else {
                  throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
                }
              });
              if (prop === "addListener") {
                p.remove = async () => remove();
              }
              return p;
            };
            wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
            Object.defineProperty(wrapper, "name", {
              value: prop,
              writable: false,
              configurable: false
            });
            return wrapper;
          };
          const addListener = createPluginMethodWrapper("addListener");
          const removeListener = createPluginMethodWrapper("removeListener");
          const addListenerNative = (eventName, callback) => {
            const call = addListener({ eventName }, callback).then((callbackId) => callbackId);
            const remove = async () => {
              const callbackId = await call;
              await removeListener({
                eventName,
                callbackId
              });
            };
            const p = new Promise((resolve) => call.then(() => resolve({ remove })));
            p.remove = async () => {
              console.warn(`Using addListener() without 'await' is deprecated.`);
              await remove();
            };
            return p;
          };
          const proxy = new Proxy({}, {
            get(_, prop) {
              switch (prop) {
                // https://github.com/facebook/react/issues/20030
                case "$$typeof":
                  return void 0;
                case "toJSON":
                  return () => ({});
                case "addListener":
                  return pluginHeader ? addListenerNative : addListener;
                case "removeListener":
                  return removeListener;
                default:
                  return createPluginMethodWrapper(prop);
              }
            }
          });
          Plugins[pluginName] = proxy;
          registeredPlugins.set(pluginName, {
            name: pluginName,
            proxy,
            platforms: /* @__PURE__ */ new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
          });
          return proxy;
        };
        if (!cap.convertFileSrc) {
          cap.convertFileSrc = (filePath) => filePath;
        }
        cap.getPlatform = getPlatform;
        cap.handleError = handleError;
        cap.isNativePlatform = isNativePlatform;
        cap.isPluginAvailable = isPluginAvailable;
        cap.registerPlugin = registerPlugin2;
        cap.Exception = CapacitorException;
        cap.DEBUG = !!cap.DEBUG;
        cap.isLoggingEnabled = !!cap.isLoggingEnabled;
        return cap;
      };
      initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
      Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
      registerPlugin = Capacitor.registerPlugin;
      WebPlugin = class {
        constructor() {
          this.listeners = {};
          this.retainedEventArguments = {};
          this.windowListeners = {};
        }
        addListener(eventName, listenerFunc) {
          let firstListener = false;
          const listeners = this.listeners[eventName];
          if (!listeners) {
            this.listeners[eventName] = [];
            firstListener = true;
          }
          this.listeners[eventName].push(listenerFunc);
          const windowListener = this.windowListeners[eventName];
          if (windowListener && !windowListener.registered) {
            this.addWindowListener(windowListener);
          }
          if (firstListener) {
            this.sendRetainedArgumentsForEvent(eventName);
          }
          const remove = async () => this.removeListener(eventName, listenerFunc);
          const p = Promise.resolve({ remove });
          return p;
        }
        async removeAllListeners() {
          this.listeners = {};
          for (const listener in this.windowListeners) {
            this.removeWindowListener(this.windowListeners[listener]);
          }
          this.windowListeners = {};
        }
        notifyListeners(eventName, data, retainUntilConsumed) {
          const listeners = this.listeners[eventName];
          if (!listeners) {
            if (retainUntilConsumed) {
              let args = this.retainedEventArguments[eventName];
              if (!args) {
                args = [];
              }
              args.push(data);
              this.retainedEventArguments[eventName] = args;
            }
            return;
          }
          listeners.forEach((listener) => listener(data));
        }
        hasListeners(eventName) {
          var _a;
          return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
        }
        registerWindowListener(windowEventName, pluginEventName) {
          this.windowListeners[pluginEventName] = {
            registered: false,
            windowEventName,
            pluginEventName,
            handler: (event) => {
              this.notifyListeners(pluginEventName, event);
            }
          };
        }
        unimplemented(msg = "not implemented") {
          return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
        }
        unavailable(msg = "not available") {
          return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
        }
        async removeListener(eventName, listenerFunc) {
          const listeners = this.listeners[eventName];
          if (!listeners) {
            return;
          }
          const index = listeners.indexOf(listenerFunc);
          if (index !== -1) {
            this.listeners[eventName].splice(index, 1);
          }
          if (!this.listeners[eventName].length) {
            this.removeWindowListener(this.windowListeners[eventName]);
          }
        }
        addWindowListener(handle) {
          window.addEventListener(handle.windowEventName, handle.handler);
          handle.registered = true;
        }
        removeWindowListener(handle) {
          if (!handle) {
            return;
          }
          window.removeEventListener(handle.windowEventName, handle.handler);
          handle.registered = false;
        }
        sendRetainedArgumentsForEvent(eventName) {
          const args = this.retainedEventArguments[eventName];
          if (!args) {
            return;
          }
          delete this.retainedEventArguments[eventName];
          args.forEach((arg) => {
            this.notifyListeners(eventName, arg);
          });
        }
      };
      encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
      decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
      CapacitorCookiesPluginWeb = class extends WebPlugin {
        async getCookies() {
          const cookies = document.cookie;
          const cookieMap = {};
          cookies.split(";").forEach((cookie) => {
            if (cookie.length <= 0)
              return;
            let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
            key = decode(key).trim();
            value = decode(value).trim();
            cookieMap[key] = value;
          });
          return cookieMap;
        }
        async setCookie(options) {
          try {
            const encodedKey = encode(options.key);
            const encodedValue = encode(options.value);
            const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
            const path = (options.path || "/").replace("path=", "");
            const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
            document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async deleteCookie(options) {
          try {
            document.cookie = `${options.key}=; Max-Age=0`;
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async clearCookies() {
          try {
            const cookies = document.cookie.split(";") || [];
            for (const cookie of cookies) {
              document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
            }
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async clearAllCookies() {
          try {
            await this.clearCookies();
          } catch (error) {
            return Promise.reject(error);
          }
        }
      };
      CapacitorCookies = registerPlugin("CapacitorCookies", {
        web: () => new CapacitorCookiesPluginWeb()
      });
      readBlobAsBase64 = async (blob) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const base64String = reader.result;
          resolve(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
        };
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(blob);
      });
      normalizeHttpHeaders = (headers = {}) => {
        const originalKeys = Object.keys(headers);
        const loweredKeys = Object.keys(headers).map((k) => k.toLocaleLowerCase());
        const normalized = loweredKeys.reduce((acc, key, index) => {
          acc[key] = headers[originalKeys[index]];
          return acc;
        }, {});
        return normalized;
      };
      buildUrlParams = (params, shouldEncode = true) => {
        if (!params)
          return null;
        const output = Object.entries(params).reduce((accumulator, entry) => {
          const [key, value] = entry;
          let encodedValue;
          let item;
          if (Array.isArray(value)) {
            item = "";
            value.forEach((str) => {
              encodedValue = shouldEncode ? encodeURIComponent(str) : str;
              item += `${key}=${encodedValue}&`;
            });
            item.slice(0, -1);
          } else {
            encodedValue = shouldEncode ? encodeURIComponent(value) : value;
            item = `${key}=${encodedValue}`;
          }
          return `${accumulator}&${item}`;
        }, "");
        return output.substr(1);
      };
      buildRequestInit = (options, extra = {}) => {
        const output = Object.assign({ method: options.method || "GET", headers: options.headers }, extra);
        const headers = normalizeHttpHeaders(options.headers);
        const type = headers["content-type"] || "";
        if (typeof options.data === "string") {
          output.body = options.data;
        } else if (type.includes("application/x-www-form-urlencoded")) {
          const params = new URLSearchParams();
          for (const [key, value] of Object.entries(options.data || {})) {
            params.set(key, value);
          }
          output.body = params.toString();
        } else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
          const form = new FormData();
          if (options.data instanceof FormData) {
            options.data.forEach((value, key) => {
              form.append(key, value);
            });
          } else {
            for (const key of Object.keys(options.data)) {
              form.append(key, options.data[key]);
            }
          }
          output.body = form;
          const headers2 = new Headers(output.headers);
          headers2.delete("content-type");
          output.headers = headers2;
        } else if (type.includes("application/json") || typeof options.data === "object") {
          output.body = JSON.stringify(options.data);
        }
        return output;
      };
      CapacitorHttpPluginWeb = class extends WebPlugin {
        /**
         * Perform an Http request given a set of options
         * @param options Options to build the HTTP request
         */
        async request(options) {
          const requestInit = buildRequestInit(options, options.webFetchExtra);
          const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
          const url = urlParams ? `${options.url}?${urlParams}` : options.url;
          const response = await fetch(url, requestInit);
          const contentType = response.headers.get("content-type") || "";
          let { responseType = "text" } = response.ok ? options : {};
          if (contentType.includes("application/json")) {
            responseType = "json";
          }
          let data;
          let blob;
          switch (responseType) {
            case "arraybuffer":
            case "blob":
              blob = await response.blob();
              data = await readBlobAsBase64(blob);
              break;
            case "json":
              data = await response.json();
              break;
            case "document":
            case "text":
            default:
              data = await response.text();
          }
          const headers = {};
          response.headers.forEach((value, key) => {
            headers[key] = value;
          });
          return {
            data,
            headers,
            status: response.status,
            url: response.url
          };
        }
        /**
         * Perform an Http GET request given a set of options
         * @param options Options to build the HTTP request
         */
        async get(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
        }
        /**
         * Perform an Http POST request given a set of options
         * @param options Options to build the HTTP request
         */
        async post(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
        }
        /**
         * Perform an Http PUT request given a set of options
         * @param options Options to build the HTTP request
         */
        async put(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
        }
        /**
         * Perform an Http PATCH request given a set of options
         * @param options Options to build the HTTP request
         */
        async patch(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
        }
        /**
         * Perform an Http DELETE request given a set of options
         * @param options Options to build the HTTP request
         */
        async delete(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
        }
      };
      CapacitorHttp = registerPlugin("CapacitorHttp", {
        web: () => new CapacitorHttpPluginWeb()
      });
      (function(SystemBarsStyle2) {
        SystemBarsStyle2["Dark"] = "DARK";
        SystemBarsStyle2["Light"] = "LIGHT";
        SystemBarsStyle2["Default"] = "DEFAULT";
      })(SystemBarsStyle || (SystemBarsStyle = {}));
      (function(SystemBarType2) {
        SystemBarType2["StatusBar"] = "StatusBar";
        SystemBarType2["NavigationBar"] = "NavigationBar";
      })(SystemBarType || (SystemBarType = {}));
      SystemBarsPluginWeb = class extends WebPlugin {
        async setStyle() {
          this.unavailable("not available for web");
        }
        async setAnimation() {
          this.unavailable("not available for web");
        }
        async show() {
          this.unavailable("not available for web");
        }
        async hide() {
          this.unavailable("not available for web");
        }
      };
      SystemBars = registerPlugin("SystemBars", {
        web: () => new SystemBarsPluginWeb()
      });
    }
  });

  // node_modules/@capacitor/app/dist/esm/web.js
  var web_exports = {};
  __export(web_exports, {
    AppWeb: () => AppWeb
  });
  var AppWeb;
  var init_web = __esm({
    "node_modules/@capacitor/app/dist/esm/web.js"() {
      init_dist();
      AppWeb = class extends WebPlugin {
        constructor() {
          super();
          this.handleVisibilityChange = () => {
            const data = {
              isActive: document.hidden !== true
            };
            this.notifyListeners("appStateChange", data);
            if (document.hidden) {
              this.notifyListeners("pause", null);
            } else {
              this.notifyListeners("resume", null);
            }
          };
          document.addEventListener("visibilitychange", this.handleVisibilityChange, false);
        }
        exitApp() {
          throw this.unimplemented("Not implemented on web.");
        }
        async getInfo() {
          throw this.unimplemented("Not implemented on web.");
        }
        async getLaunchUrl() {
          return { url: "" };
        }
        async getState() {
          return { isActive: document.hidden !== true };
        }
        async minimizeApp() {
          throw this.unimplemented("Not implemented on web.");
        }
        async toggleBackButtonHandler() {
          throw this.unimplemented("Not implemented on web.");
        }
        async toggleEdgeGestureHandler() {
          throw this.unimplemented("Not implemented on web.");
        }
        async getAppLanguage() {
          return {
            value: navigator.language.split("-")[0].toLowerCase()
          };
        }
      };
    }
  });

  // node_modules/@capacitor/preferences/dist/esm/web.js
  var web_exports2 = {};
  __export(web_exports2, {
    PreferencesWeb: () => PreferencesWeb
  });
  var PreferencesWeb;
  var init_web2 = __esm({
    "node_modules/@capacitor/preferences/dist/esm/web.js"() {
      init_dist();
      PreferencesWeb = class extends WebPlugin {
        constructor() {
          super(...arguments);
          this.group = "CapacitorStorage";
        }
        async configure({ group }) {
          if (typeof group === "string") {
            this.group = group;
          }
        }
        async get(options) {
          const value = this.impl.getItem(this.applyPrefix(options.key));
          return { value };
        }
        async set(options) {
          this.impl.setItem(this.applyPrefix(options.key), options.value);
        }
        async remove(options) {
          this.impl.removeItem(this.applyPrefix(options.key));
        }
        async keys() {
          const keys = this.rawKeys().map((k) => k.substring(this.prefix.length));
          return { keys };
        }
        async clear() {
          for (const key of this.rawKeys()) {
            this.impl.removeItem(key);
          }
        }
        async migrate() {
          var _a;
          const migrated = [];
          const existing = [];
          const oldprefix = "_cap_";
          const keys = Object.keys(this.impl).filter((k) => k.indexOf(oldprefix) === 0);
          for (const oldkey of keys) {
            const key = oldkey.substring(oldprefix.length);
            const value = (_a = this.impl.getItem(oldkey)) !== null && _a !== void 0 ? _a : "";
            const { value: currentValue } = await this.get({ key });
            if (typeof currentValue === "string") {
              existing.push(key);
            } else {
              await this.set({ key, value });
              migrated.push(key);
            }
          }
          return { migrated, existing };
        }
        async removeOld() {
          const oldprefix = "_cap_";
          const keys = Object.keys(this.impl).filter((k) => k.indexOf(oldprefix) === 0);
          for (const oldkey of keys) {
            this.impl.removeItem(oldkey);
          }
        }
        get impl() {
          return window.localStorage;
        }
        get prefix() {
          return this.group === "NativeStorage" ? "" : `${this.group}.`;
        }
        rawKeys() {
          return Object.keys(this.impl).filter((k) => k.indexOf(this.prefix) === 0);
        }
        applyPrefix(key) {
          return this.prefix + key;
        }
      };
    }
  });

  // node_modules/capacitor-secure-storage-plugin/dist/esm/web.js
  var web_exports3 = {};
  __export(web_exports3, {
    SecureStoragePluginWeb: () => SecureStoragePluginWeb
  });
  var SecureStoragePluginWeb;
  var init_web3 = __esm({
    "node_modules/capacitor-secure-storage-plugin/dist/esm/web.js"() {
      init_dist();
      SecureStoragePluginWeb = class extends WebPlugin {
        constructor() {
          super(...arguments);
          this.PREFIX = "cap_sec_";
          this.addPrefix = (key) => this.PREFIX + key;
          this.removePrefix = (key) => key.replace(this.PREFIX, "");
        }
        get(options) {
          const value = localStorage.getItem(this.addPrefix(options.key));
          return value !== null ? Promise.resolve({
            value: atob(value)
          }) : Promise.reject("Item with given key does not exist");
        }
        set(options) {
          localStorage.setItem(this.addPrefix(options.key), btoa(options.value));
          return Promise.resolve({ value: true });
        }
        remove(options) {
          if (localStorage.getItem(this.addPrefix(options.key))) {
            localStorage.removeItem(this.addPrefix(options.key));
            return Promise.resolve({ value: true });
          } else {
            return Promise.reject("Item with given key does not exist");
          }
        }
        clear() {
          for (const key in localStorage) {
            if (key.indexOf(this.PREFIX) === 0) {
              localStorage.removeItem(key);
            }
          }
          return Promise.resolve({ value: true });
        }
        keys() {
          const keys = Object.keys(localStorage).filter((k) => k.indexOf(this.PREFIX) === 0).map(this.removePrefix);
          return Promise.resolve({ value: keys });
        }
        getPlatform() {
          return Promise.resolve({ value: "web" });
        }
      };
    }
  });

  // node_modules/@capgo/capacitor-native-biometric/dist/esm/definitions.js
  var BiometryType, AuthenticationStrength, AccessControl, BiometricAuthError;
  var init_definitions = __esm({
    "node_modules/@capgo/capacitor-native-biometric/dist/esm/definitions.js"() {
      (function(BiometryType2) {
        BiometryType2[BiometryType2["NONE"] = 0] = "NONE";
        BiometryType2[BiometryType2["TOUCH_ID"] = 1] = "TOUCH_ID";
        BiometryType2[BiometryType2["FACE_ID"] = 2] = "FACE_ID";
        BiometryType2[BiometryType2["FINGERPRINT"] = 3] = "FINGERPRINT";
        BiometryType2[BiometryType2["FACE_AUTHENTICATION"] = 4] = "FACE_AUTHENTICATION";
        BiometryType2[BiometryType2["IRIS_AUTHENTICATION"] = 5] = "IRIS_AUTHENTICATION";
        BiometryType2[BiometryType2["MULTIPLE"] = 6] = "MULTIPLE";
        BiometryType2[BiometryType2["DEVICE_CREDENTIAL"] = 7] = "DEVICE_CREDENTIAL";
      })(BiometryType || (BiometryType = {}));
      (function(AuthenticationStrength2) {
        AuthenticationStrength2[AuthenticationStrength2["NONE"] = 0] = "NONE";
        AuthenticationStrength2[AuthenticationStrength2["STRONG"] = 1] = "STRONG";
        AuthenticationStrength2[AuthenticationStrength2["WEAK"] = 2] = "WEAK";
      })(AuthenticationStrength || (AuthenticationStrength = {}));
      (function(AccessControl2) {
        AccessControl2[AccessControl2["NONE"] = 0] = "NONE";
        AccessControl2[AccessControl2["BIOMETRY_CURRENT_SET"] = 1] = "BIOMETRY_CURRENT_SET";
        AccessControl2[AccessControl2["BIOMETRY_ANY"] = 2] = "BIOMETRY_ANY";
      })(AccessControl || (AccessControl = {}));
      (function(BiometricAuthError2) {
        BiometricAuthError2[BiometricAuthError2["UNKNOWN_ERROR"] = 0] = "UNKNOWN_ERROR";
        BiometricAuthError2[BiometricAuthError2["BIOMETRICS_UNAVAILABLE"] = 1] = "BIOMETRICS_UNAVAILABLE";
        BiometricAuthError2[BiometricAuthError2["USER_LOCKOUT"] = 2] = "USER_LOCKOUT";
        BiometricAuthError2[BiometricAuthError2["BIOMETRICS_NOT_ENROLLED"] = 3] = "BIOMETRICS_NOT_ENROLLED";
        BiometricAuthError2[BiometricAuthError2["USER_TEMPORARY_LOCKOUT"] = 4] = "USER_TEMPORARY_LOCKOUT";
        BiometricAuthError2[BiometricAuthError2["AUTHENTICATION_FAILED"] = 10] = "AUTHENTICATION_FAILED";
        BiometricAuthError2[BiometricAuthError2["APP_CANCEL"] = 11] = "APP_CANCEL";
        BiometricAuthError2[BiometricAuthError2["INVALID_CONTEXT"] = 12] = "INVALID_CONTEXT";
        BiometricAuthError2[BiometricAuthError2["NOT_INTERACTIVE"] = 13] = "NOT_INTERACTIVE";
        BiometricAuthError2[BiometricAuthError2["PASSCODE_NOT_SET"] = 14] = "PASSCODE_NOT_SET";
        BiometricAuthError2[BiometricAuthError2["SYSTEM_CANCEL"] = 15] = "SYSTEM_CANCEL";
        BiometricAuthError2[BiometricAuthError2["USER_CANCEL"] = 16] = "USER_CANCEL";
        BiometricAuthError2[BiometricAuthError2["USER_FALLBACK"] = 17] = "USER_FALLBACK";
        BiometricAuthError2[BiometricAuthError2["NO_PROTECTED_CREDENTIALS_FOUND"] = 21] = "NO_PROTECTED_CREDENTIALS_FOUND";
      })(BiometricAuthError || (BiometricAuthError = {}));
    }
  });

  // node_modules/@capgo/capacitor-native-biometric/dist/esm/web.js
  var web_exports4 = {};
  __export(web_exports4, {
    NativeBiometricWeb: () => NativeBiometricWeb
  });
  var NativeBiometricWeb;
  var init_web4 = __esm({
    "node_modules/@capgo/capacitor-native-biometric/dist/esm/web.js"() {
      init_dist();
      init_definitions();
      NativeBiometricWeb = class extends WebPlugin {
        constructor() {
          super();
          this.credentialStore = /* @__PURE__ */ new Map();
          this.dataStore = /* @__PURE__ */ new Map();
        }
        isAvailable() {
          return Promise.resolve({
            isAvailable: true,
            authenticationStrength: AuthenticationStrength.STRONG,
            biometryType: BiometryType.TOUCH_ID,
            deviceIsSecure: true,
            strongBiometryIsAvailable: true
          });
        }
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        async addListener(_eventName, _listener) {
          return {
            remove: async () => {
            }
          };
        }
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        verifyIdentity(_options) {
          console.log("verifyIdentity (dummy implementation)");
          return Promise.resolve();
        }
        getCredentials(_options) {
          console.log("getCredentials (dummy implementation)", { server: _options.server });
          const credentials = this.credentialStore.get(_options.server);
          if (!credentials) {
            throw new Error("No credentials found for the specified server");
          }
          return Promise.resolve(credentials);
        }
        getSecureCredentials(_options) {
          console.log("getSecureCredentials (dummy implementation)", { server: _options.server });
          const credentials = this.credentialStore.get(_options.server);
          if (!credentials) {
            throw new Error("No credentials found for the specified server");
          }
          return Promise.resolve(credentials);
        }
        setCredentials(_options) {
          console.log("setCredentials (dummy implementation)", { server: _options.server });
          this.credentialStore.set(_options.server, {
            username: _options.username,
            password: _options.password
          });
          return Promise.resolve();
        }
        deleteCredentials(_options) {
          console.log("deleteCredentials (dummy implementation)", { server: _options.server });
          this.credentialStore.delete(_options.server);
          return Promise.resolve();
        }
        isCredentialsSaved(_options) {
          console.log("isCredentialsSaved (dummy implementation)", { server: _options.server });
          return Promise.resolve({ isSaved: this.credentialStore.has(_options.server) });
        }
        setData(_options) {
          console.log("setData (dummy implementation)", { key: _options.key });
          this.dataStore.set(_options.key, _options.value);
          return Promise.resolve();
        }
        getData(_options) {
          console.log("getData (dummy implementation)", { key: _options.key });
          const value = this.dataStore.get(_options.key);
          if (value === void 0) {
            throw new Error("No data found for the specified key");
          }
          return Promise.resolve({ value });
        }
        getSecureData(_options) {
          console.log("getSecureData (dummy implementation)", { key: _options.key });
          const value = this.dataStore.get(_options.key);
          if (value === void 0) {
            throw new Error("No protected data found for the specified key");
          }
          return Promise.resolve({ value });
        }
        deleteData(_options) {
          console.log("deleteData (dummy implementation)", { key: _options.key });
          this.dataStore.delete(_options.key);
          return Promise.resolve();
        }
        isDataSaved(_options) {
          console.log("isDataSaved (dummy implementation)", { key: _options.key });
          return Promise.resolve({ isSaved: this.dataStore.has(_options.key) });
        }
        async getPluginVersion() {
          return { version: "web" };
        }
      };
    }
  });

  // mobile-bridge/src/bridge.js
  init_dist();

  // node_modules/@capacitor/app/dist/esm/index.js
  init_dist();
  var App = registerPlugin("App", {
    web: () => Promise.resolve().then(() => (init_web(), web_exports)).then((m) => new m.AppWeb())
  });

  // node_modules/@capacitor/camera/dist/esm/index.js
  init_dist();

  // node_modules/@capacitor/camera/dist/esm/web.js
  init_dist();

  // node_modules/@capacitor/camera/dist/esm/definitions.js
  var CameraSource;
  (function(CameraSource2) {
    CameraSource2["Prompt"] = "PROMPT";
    CameraSource2["Camera"] = "CAMERA";
    CameraSource2["Photos"] = "PHOTOS";
  })(CameraSource || (CameraSource = {}));
  var CameraDirection;
  (function(CameraDirection2) {
    CameraDirection2["Rear"] = "REAR";
    CameraDirection2["Front"] = "FRONT";
  })(CameraDirection || (CameraDirection = {}));
  var CameraResultType;
  (function(CameraResultType2) {
    CameraResultType2["Uri"] = "uri";
    CameraResultType2["Base64"] = "base64";
    CameraResultType2["DataUrl"] = "dataUrl";
  })(CameraResultType || (CameraResultType = {}));
  var MediaType;
  (function(MediaType2) {
    MediaType2[MediaType2["Photo"] = 0] = "Photo";
    MediaType2[MediaType2["Video"] = 1] = "Video";
  })(MediaType || (MediaType = {}));
  var MediaTypeSelection;
  (function(MediaTypeSelection2) {
    MediaTypeSelection2[MediaTypeSelection2["Photo"] = 0] = "Photo";
    MediaTypeSelection2[MediaTypeSelection2["Video"] = 1] = "Video";
    MediaTypeSelection2[MediaTypeSelection2["All"] = 2] = "All";
  })(MediaTypeSelection || (MediaTypeSelection = {}));
  var EncodingType;
  (function(EncodingType2) {
    EncodingType2[EncodingType2["JPEG"] = 0] = "JPEG";
    EncodingType2[EncodingType2["PNG"] = 1] = "PNG";
  })(EncodingType || (EncodingType = {}));
  var CameraErrorCode;
  (function(CameraErrorCode2) {
    CameraErrorCode2["CameraPermissionDenied"] = "OS-PLUG-CAMR-0003";
    CameraErrorCode2["GalleryPermissionDenied"] = "OS-PLUG-CAMR-0005";
    CameraErrorCode2["NoCameraAvailable"] = "OS-PLUG-CAMR-0007";
    CameraErrorCode2["TakePhotoCancelled"] = "OS-PLUG-CAMR-0006";
    CameraErrorCode2["TakePhotoFailed"] = "OS-PLUG-CAMR-0010";
    CameraErrorCode2["TakePhotoInvalidArguments"] = "OS-PLUG-CAMR-0014";
    CameraErrorCode2["InvalidImageData"] = "OS-PLUG-CAMR-0008";
    CameraErrorCode2["EditPhotoFailed"] = "OS-PLUG-CAMR-0009";
    CameraErrorCode2["EditPhotoCancelled"] = "OS-PLUG-CAMR-0013";
    CameraErrorCode2["EditPhotoEmptyUri"] = "OS-PLUG-CAMR-0024";
    CameraErrorCode2["ImageNotFound"] = "OS-PLUG-CAMR-0011";
    CameraErrorCode2["ProcessImageFailed"] = "OS-PLUG-CAMR-0012";
    CameraErrorCode2["ChooseMediaFailed"] = "OS-PLUG-CAMR-0018";
    CameraErrorCode2["ChooseMediaCancelled"] = "OS-PLUG-CAMR-0020";
    CameraErrorCode2["MediaPathError"] = "OS-PLUG-CAMR-0021";
    CameraErrorCode2["FetchImageFromUriFailed"] = "OS-PLUG-CAMR-0028";
    CameraErrorCode2["RecordVideoFailed"] = "OS-PLUG-CAMR-0016";
    CameraErrorCode2["RecordVideoCancelled"] = "OS-PLUG-CAMR-0017";
    CameraErrorCode2["VideoNotFound"] = "OS-PLUG-CAMR-0025";
    CameraErrorCode2["PlayVideoFailed"] = "OS-PLUG-CAMR-0023";
    CameraErrorCode2["EncodeResultFailed"] = "OS-PLUG-CAMR-0019";
    CameraErrorCode2["FileNotFound"] = "OS-PLUG-CAMR-0027";
    CameraErrorCode2["InvalidArgument"] = "OS-PLUG-CAMR-0031";
    CameraErrorCode2["GeneralError"] = "OS-PLUG-CAMR-0026";
  })(CameraErrorCode || (CameraErrorCode = {}));

  // node_modules/@capacitor/camera/dist/esm/web.js
  var CameraWeb = class extends WebPlugin {
    async takePhoto(options) {
      return new Promise(async (resolve, reject) => {
        if (options.webUseInput) {
          this.takePhotoCameraInputExperience(options, resolve, reject);
        } else {
          this.takePhotoCameraExperience(options, resolve, reject);
        }
      });
    }
    async recordVideo(_options) {
      throw this.unimplemented("recordVideo is not implemented on Web.");
    }
    async playVideo(_options) {
      throw this.unimplemented("playVideo is not implemented on Web.");
    }
    async chooseFromGallery(options) {
      return new Promise(async (resolve, reject) => {
        this.galleryInputExperience(options, resolve, reject);
      });
    }
    async editPhoto(_options) {
      throw this.unimplemented("editPhoto is not implemented on Web.");
    }
    async editURIPhoto(_options) {
      throw this.unimplemented("editURIPhoto is not implemented on Web.");
    }
    async getPhoto(options) {
      return new Promise(async (resolve, reject) => {
        if (options.webUseInput || options.source === CameraSource.Photos) {
          this.fileInputExperience(options, resolve, reject);
        } else if (options.source === CameraSource.Prompt) {
          let actionSheet = document.querySelector("pwa-action-sheet");
          if (!actionSheet) {
            actionSheet = document.createElement("pwa-action-sheet");
            document.body.appendChild(actionSheet);
          }
          actionSheet.header = options.promptLabelHeader || "Photo";
          actionSheet.cancelable = false;
          actionSheet.options = [
            { title: options.promptLabelPhoto || "From Photos" },
            { title: options.promptLabelPicture || "Take Picture" }
          ];
          actionSheet.addEventListener("onSelection", async (e) => {
            const selection = e.detail;
            if (selection === 0) {
              this.fileInputExperience(options, resolve, reject);
            } else {
              this.cameraExperience(options, resolve, reject);
            }
          });
        } else {
          this.cameraExperience(options, resolve, reject);
        }
      });
    }
    async pickImages(_options) {
      return new Promise(async (resolve, reject) => {
        this.multipleFileInputExperience(resolve, reject);
      });
    }
    async cameraExperience(options, resolve, reject) {
      await this._setupPWACameraModal(options.direction, (photo) => this._getCameraPhoto(photo, options), () => this.fileInputExperience(options, resolve, reject), resolve, reject);
    }
    fileInputExperience(options, resolve, reject) {
      let input = document.querySelector("#_capacitor-camera-input");
      const cleanup = () => {
        var _a;
        (_a = input.parentNode) === null || _a === void 0 ? void 0 : _a.removeChild(input);
      };
      if (!input) {
        input = document.createElement("input");
        input.id = "_capacitor-camera-input";
        input.type = "file";
        input.hidden = true;
        document.body.appendChild(input);
        input.addEventListener("change", (_e) => {
          const file = input.files[0];
          let format = "jpeg";
          if (file.type === "image/png") {
            format = "png";
          } else if (file.type === "image/gif") {
            format = "gif";
          }
          if (options.resultType === "dataUrl" || options.resultType === "base64") {
            const reader = new FileReader();
            reader.addEventListener("load", () => {
              if (options.resultType === "dataUrl") {
                resolve({
                  dataUrl: reader.result,
                  format
                });
              } else if (options.resultType === "base64") {
                const b64 = reader.result.split(",")[1];
                resolve({
                  base64String: b64,
                  format
                });
              }
              cleanup();
            });
            reader.readAsDataURL(file);
          } else {
            resolve({
              webPath: URL.createObjectURL(file),
              format
            });
            cleanup();
          }
        });
        input.addEventListener("cancel", (_e) => {
          reject(new CapacitorException("User cancelled photos app"));
          cleanup();
        });
      }
      input.accept = "image/*";
      input.capture = true;
      if (options.source === CameraSource.Photos || options.source === CameraSource.Prompt) {
        input.removeAttribute("capture");
      } else if (options.direction === CameraDirection.Front) {
        input.capture = "user";
      } else if (options.direction === CameraDirection.Rear) {
        input.capture = "environment";
      }
      input.click();
    }
    multipleFileInputExperience(resolve, reject) {
      let input = document.querySelector("#_capacitor-camera-input-multiple");
      const cleanup = () => {
        var _a;
        (_a = input.parentNode) === null || _a === void 0 ? void 0 : _a.removeChild(input);
      };
      if (!input) {
        input = document.createElement("input");
        input.id = "_capacitor-camera-input-multiple";
        input.type = "file";
        input.hidden = true;
        input.multiple = true;
        document.body.appendChild(input);
        input.addEventListener("change", (_e) => {
          const photos = [];
          for (let i = 0; i < input.files.length; i++) {
            const file = input.files[i];
            let format = "jpeg";
            if (file.type === "image/png") {
              format = "png";
            } else if (file.type === "image/gif") {
              format = "gif";
            }
            photos.push({
              webPath: URL.createObjectURL(file),
              format
            });
          }
          resolve({ photos });
          cleanup();
        });
        input.addEventListener("cancel", (_e) => {
          reject(new CapacitorException("User cancelled photos app"));
          cleanup();
        });
      }
      input.accept = "image/*";
      input.click();
    }
    _getCameraPhoto(photo, options) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        const format = this._getFileFormat(photo);
        if (options.resultType === "uri") {
          resolve({
            webPath: URL.createObjectURL(photo),
            format,
            saved: false
          });
        } else {
          reader.readAsDataURL(photo);
          reader.onloadend = () => {
            const r = reader.result;
            if (options.resultType === "dataUrl") {
              resolve({
                dataUrl: r,
                format,
                saved: false
              });
            } else {
              resolve({
                base64String: r.split(",")[1],
                format,
                saved: false
              });
            }
          };
          reader.onerror = (e) => {
            reject(e);
          };
        }
      });
    }
    async takePhotoCameraExperience(options, resolve, reject) {
      await this._setupPWACameraModal(options.cameraDirection, (photo) => {
        var _a;
        return this._buildPhotoMediaResult(photo, (_a = options.includeMetadata) !== null && _a !== void 0 ? _a : false);
      }, () => this.takePhotoCameraInputExperience(options, resolve, reject), resolve, reject);
    }
    takePhotoCameraInputExperience(options, resolve, reject) {
      const input = this._createFileInput("_capacitor-camera-input-takephoto");
      const cleanup = () => {
        var _a;
        (_a = input.parentNode) === null || _a === void 0 ? void 0 : _a.removeChild(input);
      };
      input.onchange = async (_e) => {
        var _a;
        if (!this._validateFileInput(input, reject, cleanup)) {
          return;
        }
        const file = input.files[0];
        resolve(await this._buildPhotoMediaResult(file, (_a = options.includeMetadata) !== null && _a !== void 0 ? _a : false));
        cleanup();
      };
      input.oncancel = () => {
        reject(new CapacitorException("User cancelled photos app"));
        cleanup();
      };
      input.accept = "image/*";
      if (options.cameraDirection === CameraDirection.Front) {
        input.capture = "user";
      } else {
        input.capture = "environment";
      }
      input.click();
    }
    galleryInputExperience(options, resolve, reject) {
      var _a, _b;
      const input = this._createFileInput("_capacitor-camera-input-gallery");
      input.multiple = (_a = options.allowMultipleSelection) !== null && _a !== void 0 ? _a : false;
      const cleanup = () => {
        var _a2;
        (_a2 = input.parentNode) === null || _a2 === void 0 ? void 0 : _a2.removeChild(input);
      };
      input.onchange = async (_e) => {
        var _a2;
        if (!this._validateFileInput(input, reject, cleanup)) {
          return;
        }
        const results = [];
        for (let i = 0; i < input.files.length; i++) {
          const file = input.files[i];
          if (file.type.startsWith("image/")) {
            results.push(await this._buildPhotoMediaResult(file, (_a2 = options.includeMetadata) !== null && _a2 !== void 0 ? _a2 : false));
          } else if (file.type.startsWith("video/")) {
            const format = this._getFileFormat(file);
            let thumbnail;
            let resolution;
            let duration;
            try {
              const videoInfo = await this._getVideoMetadata(file);
              thumbnail = videoInfo.thumbnail;
              if (options.includeMetadata) {
                resolution = videoInfo.resolution;
                duration = videoInfo.duration;
              }
            } catch (e) {
              console.warn("Failed to get video metadata:", e);
            }
            const result = {
              type: MediaType.Video,
              thumbnail,
              webPath: URL.createObjectURL(file),
              saved: false
            };
            if (options.includeMetadata) {
              result.metadata = {
                format,
                resolution,
                size: file.size,
                creationDate: new Date(file.lastModified).toISOString(),
                duration
              };
            }
            results.push(result);
          }
        }
        resolve({ results });
        cleanup();
      };
      input.oncancel = () => {
        reject(new CapacitorException("User cancelled photos app"));
        cleanup();
      };
      const mediaType = (_b = options.mediaType) !== null && _b !== void 0 ? _b : MediaTypeSelection.Photo;
      if (mediaType === MediaTypeSelection.Photo) {
        input.accept = "image/*";
      } else if (mediaType === MediaTypeSelection.Video) {
        input.accept = "video/*";
      } else {
        input.accept = "image/*,video/*";
      }
      input.click();
    }
    _getFileFormat(file) {
      if (file.type === "image/png") {
        return "png";
      } else if (file.type === "image/gif") {
        return "gif";
      } else if (file.type.startsWith("video/")) {
        return file.type.split("/")[1];
      } else if (file.type.startsWith("image/")) {
        return "jpeg";
      }
      return file.type.split("/")[1] || "jpeg";
    }
    async _buildPhotoMediaResult(file, includeMetadata) {
      const format = this._getFileFormat(file);
      const thumbnail = await this._getBase64FromFile(file);
      const result = {
        type: MediaType.Photo,
        thumbnail,
        webPath: URL.createObjectURL(file),
        saved: false
      };
      if (includeMetadata) {
        const resolution = await this._getImageResolution(file);
        result.metadata = {
          format,
          resolution,
          size: file.size,
          creationDate: "lastModified" in file ? new Date(file.lastModified).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
        };
      }
      return result;
    }
    _validateFileInput(input, reject, cleanup) {
      if (!input.files || input.files.length === 0) {
        const message = input.multiple ? "No files selected" : "No file selected";
        reject(new CapacitorException(message));
        cleanup();
        return false;
      }
      return true;
    }
    async _setupPWACameraModal(cameraDirection, onPhotoCallback, fallbackCallback, resolve, reject) {
      if (customElements.get("pwa-camera-modal")) {
        const cameraModal = document.createElement("pwa-camera-modal");
        cameraModal.facingMode = cameraDirection === CameraDirection.Front ? "user" : "environment";
        document.body.appendChild(cameraModal);
        try {
          await cameraModal.componentOnReady();
          cameraModal.addEventListener("onPhoto", async (e) => {
            const photo = e.detail;
            if (photo === null) {
              reject(new CapacitorException("User cancelled photos app"));
            } else if (photo instanceof Error) {
              reject(photo);
            } else {
              resolve(await onPhotoCallback(photo));
            }
            cameraModal.dismiss();
            document.body.removeChild(cameraModal);
          });
          cameraModal.present();
        } catch (_a) {
          fallbackCallback();
        }
      } else {
        console.error(`Unable to load PWA Element 'pwa-camera-modal'. See the docs: https://capacitorjs.com/docs/web/pwa-elements.`);
        fallbackCallback();
      }
    }
    _createFileInput(id) {
      let input = document.querySelector(`#${id}`);
      if (!input) {
        input = document.createElement("input");
        input.id = id;
        input.type = "file";
        input.hidden = true;
        document.body.appendChild(input);
      }
      return input;
    }
    async _getImageResolution(image) {
      try {
        const bitmap = await createImageBitmap(image);
        const resolution = `${bitmap.width}x${bitmap.height}`;
        bitmap.close();
        return resolution;
      } catch (e) {
        console.warn("Failed to get image resolution:", e);
        return void 0;
      }
    }
    _getBase64FromFile(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result;
          const base64 = dataUrl.split(",")[1];
          resolve(base64);
        };
        reader.onerror = (e) => {
          reject(e);
        };
        reader.readAsDataURL(file);
      });
    }
    _getVideoMetadata(videoFile) {
      return new Promise((resolve) => {
        const video = document.createElement("video");
        video.preload = "metadata";
        video.muted = true;
        video.onloadedmetadata = () => {
          const seekTime = Math.min(1, video.duration * 0.1);
          video.currentTime = seekTime;
        };
        video.onseeked = () => {
          const result = {
            resolution: `${video.videoWidth}x${video.videoHeight}`,
            duration: video.duration
          };
          try {
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              result.thumbnail = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
            }
          } catch (e) {
            console.warn("Failed to generate video thumbnail:", e);
          }
          URL.revokeObjectURL(video.src);
          resolve(result);
        };
        video.onerror = () => {
          URL.revokeObjectURL(video.src);
          resolve({});
        };
        video.src = URL.createObjectURL(videoFile);
      });
    }
    async checkPermissions() {
      if (typeof navigator === "undefined" || !navigator.permissions) {
        throw this.unavailable("Permissions API not available in this browser");
      }
      try {
        const permission = await window.navigator.permissions.query({
          name: "camera"
        });
        return {
          camera: permission.state,
          photos: "granted"
        };
      } catch (_a) {
        throw this.unavailable("Camera permissions are not available in this browser");
      }
    }
    async requestPermissions() {
      throw this.unimplemented("Not implemented on web.");
    }
    async pickLimitedLibraryPhotos() {
      throw this.unavailable("Not implemented on web.");
    }
    async getLimitedLibraryPhotos() {
      throw this.unavailable("Not implemented on web.");
    }
  };
  var Camera = new CameraWeb();

  // node_modules/@capacitor/camera/dist/esm/index.js
  var Camera2 = registerPlugin("Camera", {
    web: () => new CameraWeb()
  });

  // node_modules/@capacitor/preferences/dist/esm/index.js
  init_dist();
  var Preferences = registerPlugin("Preferences", {
    web: () => Promise.resolve().then(() => (init_web2(), web_exports2)).then((m) => new m.PreferencesWeb())
  });

  // node_modules/@capacitor/push-notifications/dist/esm/index.js
  init_dist();
  var PushNotifications = registerPlugin("PushNotifications", {});

  // node_modules/capacitor-secure-storage-plugin/dist/esm/index.js
  init_dist();
  var SecureStoragePlugin = registerPlugin("SecureStoragePlugin", {
    web: () => Promise.resolve().then(() => (init_web3(), web_exports3)).then((m) => new m.SecureStoragePluginWeb())
  });

  // node_modules/@capgo/capacitor-native-biometric/dist/esm/index.js
  init_dist();
  init_definitions();
  var NativeBiometric = registerPlugin("NativeBiometric", {
    web: () => Promise.resolve().then(() => (init_web4(), web_exports4)).then((m) => new m.NativeBiometricWeb())
  });

  // mobile-bridge/src/bridge.js
  var AUTH_KEY = "lc.secure.auth.v1";
  var DEVICE_ID_KEY = "lc.device.id";
  var TOKEN_KEY = "lc.push.token";
  var info = { native: Capacitor.isNativePlatform(), platform: Capacitor.getPlatform() };
  var native = info.native;
  var secure = native ? SecureStoragePlugin : null;
  var autoLoginActive = false;
  function json(response) {
    return response.json().catch(() => ({}));
  }
  function apiPost(path, body) {
    return fetch(`/api${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
      credentials: "same-origin",
      body: JSON.stringify(body || {})
    });
  }
  async function getAuthState() {
    if (!secure) return null;
    try {
      const result = await secure.get({ key: AUTH_KEY });
      if (!result || !result.value) return null;
      const value = JSON.parse(result.value);
      return value && value.username && value.password ? value : null;
    } catch {
      return null;
    }
  }
  async function setAuthState(state) {
    if (!secure) return;
    const { username, password, userId, name, role } = state || {};
    if (!username || !password) return;
    await secure.set({
      key: AUTH_KEY,
      value: JSON.stringify({ username, password, userId, name, role, savedAt: Date.now() })
    });
  }
  async function clearAuthState() {
    if (!secure) return;
    try {
      await secure.remove({ key: AUTH_KEY });
    } catch {
    }
  }
  async function availableBiometric() {
    if (!native) return { available: false, reason: "Not available on the web." };
    try {
      const result = await NativeBiometric.isAvailable({ useFallback: true });
      return {
        available: result && result.isAvailable === true,
        reason: result && result.isAvailable === true ? "" : "Biometric unlock is not set up on this device."
      };
    } catch (error) {
      return { available: false, reason: (error == null ? void 0 : error.message) || "Biometrics unavailable." };
    }
  }
  async function verifyBiometric(auth = null) {
    const identity = auth || await getAuthState();
    if (!identity) return { ok: false, reason: "Enable biometric unlock first." };
    try {
      await NativeBiometric.verifyIdentity({
        reason: "Unlock your Learners Connect account",
        title: "Biometric unlock",
        subtitle: `Signing in as ${identity.username}`,
        description: "Verify it is you to continue.",
        useFallback: true,
        maxAttempts: 3
      });
      return { ok: true, auth: identity };
    } catch (error) {
      const message = (error == null ? void 0 : error.message) || "";
      const cancelled = /cancel/i.test(message);
      return {
        ok: false,
        cancelled,
        reason: cancelled ? "" : message || "Biometric verification failed."
      };
    }
  }
  async function loginWithPassword(username, password, save = false) {
    const response = await apiPost("/auth/login", { username, password });
    if (!response.ok) {
      const payload2 = await json(response);
      return { ok: false, status: response.status, reason: payload2.error || "Sign-in failed." };
    }
    const payload = await json(response);
    if (save) await setAuthState({ ...payload.user || {}, username, password });
    return { ok: true, user: payload.user || null };
  }
  async function autoLogin() {
    if (!native) return { ok: false };
    const auth = await getAuthState();
    if (!auth) return { ok: false };
    if (!(await availableBiometric()).available) return { ok: false };
    const verified = await verifyBiometric(auth);
    if (!verified.ok) return { ok: false, reason: verified.reason };
    autoLoginActive = true;
    try {
      const result = await loginWithPassword(auth.username, auth.password, false);
      if (!result.ok && result.status === 401) await clearAuthState();
      return result;
    } finally {
      autoLoginActive = false;
    }
  }
  async function promptCredentials() {
    var _a;
    const existing = await getAuthState();
    const username = (_a = window.prompt("Username", (existing == null ? void 0 : existing.username) || "")) == null ? void 0 : _a.trim();
    if (!username) return null;
    const password = window.prompt("Password");
    if (!password) return null;
    return { username, password };
  }
  async function enableBiometric() {
    const availability = await availableBiometric();
    if (!availability.available) return { ok: false, reason: "Biometric unlock is not available on this device." };
    let credentials = await getAuthState();
    if (!credentials) {
      credentials = await promptCredentials();
      if (!credentials) return { ok: false, reason: "Credentials are required to enable biometric unlock." };
      const check = await loginWithPassword(credentials.username, credentials.password, false);
      if (!check.ok) return check;
    }
    const verified = await verifyBiometric(credentials);
    if (!verified.ok) return verified;
    await setAuthState(credentials);
    return { ok: true };
  }
  async function deviceId() {
    const stored = await Preferences.get({ key: DEVICE_ID_KEY });
    if (stored.value) return stored.value;
    const generated = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    await Preferences.set({ key: DEVICE_ID_KEY, value: generated });
    return generated;
  }
  async function registerPushToken(token) {
    if (!native || !token) return;
    const me = await fetch("/api/auth/me", { credentials: "same-origin" }).then(json).catch(() => ({}));
    if (!me.user) return;
    await apiPost("/mobile/push-token", {
      token,
      deviceId: await deviceId(),
      userId: me.user.id,
      platform: info.platform
    });
  }
  function bindPush() {
    if (!native) return;
    PushNotifications.addListener("registration", async ({ value }) => {
      await Preferences.set({ key: TOKEN_KEY, value });
      await registerPushToken(value).catch((error) => console.warn("Push token upload failed", error));
    });
    PushNotifications.addListener("registrationError", (error) => console.warn("Push registration failed", error));
    PushNotifications.addListener("pushNotificationReceived", (notification) => {
      if (window.LearnersConnectToast) window.LearnersConnectToast(notification.body || notification.title || "New notification");
    });
    PushNotifications.addListener("pushNotificationActionPerformed", () => window.focus());
    (async () => {
      try {
        await PushNotifications.createChannel({
          id: "learners_connect",
          name: "Learners Connect",
          description: "Quiz, announcement and result notifications",
          importance: 5,
          visibility: 0,
          vibration: true,
          lights: true
        });
        const permission = await PushNotifications.requestPermissions();
        if (permission.display === "granted") await PushNotifications.register();
      } catch (error) {
        console.warn("Push permission failed", error);
      }
    })();
  }
  function toast(message, kind = "info") {
    const root = document.getElementById("toasts");
    if (!root) return;
    const node = document.createElement("div");
    node.className = `toast ${kind === "error" ? "error" : ""}`;
    node.textContent = message;
    root.appendChild(node);
    setTimeout(() => node.remove(), 5e3);
  }
  window.LearnersConnectToast = toast;
  function addMobileControls() {
    var _a, _b;
    if (!native) return;
    const topbar = document.querySelector(".topbar-inner");
    if (!topbar) {
      const stale = document.getElementById("lc-mobile-controls");
      if (stale) stale.remove();
      return;
    }
    if (document.getElementById("lc-mobile-controls")) return;
    const roleText = (((_a = document.querySelector(".topbar-user .user-meta span")) == null ? void 0 : _a.textContent) || "").toLowerCase();
    const canUpload = roleText.includes("teacher") || roleText.includes("admin");
    const controls = document.createElement("div");
    controls.id = "lc-mobile-controls";
    controls.className = "lc-mobile-controls";
    controls.innerHTML = `
    ${canUpload ? '<button type="button" id="lc-mobile-camera" aria-label="Take photo">Camera</button>' : ""}
    <button type="button" id="lc-mobile-unlock" aria-label="Set up biometric unlock">Biometric</button>
    <button type="button" id="lc-mobile-signout" aria-label="Sign out">Sign out</button>
  `;
    document.body.appendChild(controls);
    (_b = document.getElementById("lc-mobile-camera")) == null ? void 0 : _b.addEventListener("click", async () => {
      try {
        const photo = await Camera2.getPhoto({ quality: 80, resultType: "dataUrl", source: "camera" });
        window.__lcMobilePhoto = photo.dataUrl;
        const input = document.querySelector('form[data-form="create-material"] input[type="file"]');
        if (input && photo.dataUrl) {
          const blob = await fetch(photo.dataUrl).then((response) => response.blob());
          const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
          const transfer = new DataTransfer();
          transfer.items.add(file);
          input.files = transfer.files;
          input.dispatchEvent(new Event("change", { bubbles: true }));
          toast("Photo attached to the material upload.");
        } else {
          toast("Photo captured. Open the materials form to attach a file.");
        }
      } catch (error) {
        if (!String((error == null ? void 0 : error.message) || "").toLowerCase().includes("cancel")) toast(error.message || "Camera unavailable.", "error");
      }
    });
    document.getElementById("lc-mobile-unlock").addEventListener("click", async () => {
      const result = await enableBiometric();
      if (result.ok) toast("Biometric unlock enabled.");
      else if (!result.cancelled) toast(result.reason || "Biometric unlock could not be enabled.", "error");
    });
    document.getElementById("lc-mobile-signout").addEventListener("click", async () => {
      const savedToken = (await Preferences.get({ key: TOKEN_KEY })).value;
      if (savedToken) {
        await fetch(`/api/mobile/push-token?token=${encodeURIComponent(savedToken)}`, {
          method: "DELETE",
          headers: { "X-Requested-With": "XMLHttpRequest" },
          credentials: "same-origin"
        }).catch(() => {
        });
        await Preferences.remove({ key: TOKEN_KEY });
      }
      await clearAuthState();
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "X-Requested-With": "XMLHttpRequest" },
        credentials: "same-origin"
      });
      window.location.reload();
    });
  }
  async function boot() {
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker.register("/sw.js").catch((error) => console.warn("Offline shell unavailable", error));
    }
    if (native) {
      document.body.classList.add("lc-native");
      App.addListener("appStateChange", ({ isActive }) => {
        if (isActive) window.dispatchEvent(new CustomEvent("lc:resume"));
      });
      App.addListener("backButton", ({ canGoBack }) => {
        if (canGoBack) window.history.back();
        else App.exitApp();
      });
      bindPush();
      new MutationObserver(addMobileControls).observe(document.documentElement, { childList: true, subtree: true });
      addMobileControls();
      const auth = await getAuthState();
      if (auth) {
        const loggedIn = await fetch("/api/auth/me", { credentials: "same-origin" }).then((r) => r.ok).catch(() => false);
        if (!loggedIn) {
          const result = await autoLogin();
          if (result.ok) window.location.reload();
          else if (result.reason) toast(result.reason, "error");
        }
      }
    }
    let pendingLogin = null;
    document.addEventListener("submit", (event) => {
      const form = event.target;
      if (!native || !form || form.dataset.form !== "login") return;
      const data = new FormData(form);
      const username = String(data.get("username") || "").trim();
      const password = String(data.get("password") || "");
      if (!username || !password) return;
      pendingLogin = window.confirm("Save this sign-in for biometric unlock on this device?") ? { username, password } : null;
    }, true);
    if (native) {
      const nativeFetch = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const url = typeof input === "string" ? input : input && input.url;
        const isLogout = Boolean(url && url.includes("/api/auth/logout"));
        if (isLogout) {
          const savedToken = (await Preferences.get({ key: TOKEN_KEY })).value;
          if (savedToken) {
            await nativeFetch(`/api/mobile/push-token?token=${encodeURIComponent(savedToken)}`, {
              method: "DELETE",
              headers: { "X-Requested-With": "XMLHttpRequest" },
              credentials: "same-origin"
            }).catch(() => {
            });
            await Preferences.remove({ key: TOKEN_KEY });
          }
        }
        const response = await nativeFetch(input, init);
        if (response.ok && isLogout) await clearAuthState();
        if (pendingLogin && url && url.includes("/api/auth/login")) {
          if (response.ok) {
            const payload = await response.clone().json().catch(() => ({}));
            await setAuthState({ ...payload.user || {}, ...pendingLogin });
          }
          pendingLogin = null;
        } else if (!autoLoginActive && response.ok && url && url.includes("/api/auth/login")) {
          await clearAuthState();
        }
        if (response.ok && url && url.includes("/api/auth/login")) {
          const savedToken = (await Preferences.get({ key: TOKEN_KEY })).value;
          if (savedToken) registerPushToken(savedToken).catch(() => {
          });
        }
        if (response.ok && url && url.includes("/api/auth/change-password")) {
          const saved = await getAuthState();
          const body = typeof (init == null ? void 0 : init.body) === "string" ? JSON.parse(init.body) : null;
          if (saved && body && body.newPassword) {
            await setAuthState({ ...saved, password: body.newPassword });
          }
        }
        return response;
      };
    }
    Object.defineProperty(window, "LearnersConnectMobile", {
      value: Object.freeze({
        info,
        getAuthState,
        setAuthState,
        clearAuthState,
        availableBiometric,
        verifyBiometric,
        enableBiometric,
        loginWithPassword,
        autoLogin,
        apiPost,
        toast
      }),
      configurable: false
    });
  }
  boot();
})();
/*! Bundled license information:

@capacitor/core/dist/index.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
