var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/papaparse/papaparse.js
var require_papaparse = __commonJS({
  "node_modules/papaparse/papaparse.js"(exports, module) {
    (function(root, factory) {
      if (typeof define === "function" && define.amd) {
        define([], factory);
      } else if (typeof module === "object" && typeof exports !== "undefined") {
        module.exports = factory();
      } else {
        root.Papa = factory();
      }
    })(exports, function moduleFactory() {
      "use strict";
      var global = function() {
        if (typeof self !== "undefined") {
          return self;
        }
        if (typeof window !== "undefined") {
          return window;
        }
        if (typeof global !== "undefined") {
          return global;
        }
        return {};
      }();
      function getWorkerBlob() {
        var URL = global.URL || global.webkitURL || null;
        var code = moduleFactory.toString();
        return Papa2.BLOB_URL || (Papa2.BLOB_URL = URL.createObjectURL(new Blob(["var global = (function() { if (typeof self !== 'undefined') { return self; } if (typeof window !== 'undefined') { return window; } if (typeof global !== 'undefined') { return global; } return {}; })(); global.IS_PAPA_WORKER=true; ", "(", code, ")();"], { type: "text/javascript" })));
      }
      var IS_WORKER = !global.document && !!global.postMessage, IS_PAPA_WORKER = global.IS_PAPA_WORKER || false;
      var workers = {}, workerIdCounter = 0;
      var Papa2 = {};
      Papa2.parse = CsvToJson;
      Papa2.unparse = JsonToCsv;
      Papa2.RECORD_SEP = String.fromCharCode(30);
      Papa2.UNIT_SEP = String.fromCharCode(31);
      Papa2.BYTE_ORDER_MARK = "\uFEFF";
      Papa2.BAD_DELIMITERS = ["\r", "\n", '"', Papa2.BYTE_ORDER_MARK];
      Papa2.WORKERS_SUPPORTED = !IS_WORKER && !!global.Worker;
      Papa2.NODE_STREAM_INPUT = 1;
      Papa2.LocalChunkSize = 1024 * 1024 * 10;
      Papa2.RemoteChunkSize = 1024 * 1024 * 5;
      Papa2.DefaultDelimiter = ",";
      Papa2.Parser = Parser;
      Papa2.ParserHandle = ParserHandle;
      Papa2.NetworkStreamer = NetworkStreamer;
      Papa2.FileStreamer = FileStreamer;
      Papa2.StringStreamer = StringStreamer;
      Papa2.ReadableStreamStreamer = ReadableStreamStreamer;
      if (typeof PAPA_BROWSER_CONTEXT === "undefined") {
        Papa2.DuplexStreamStreamer = DuplexStreamStreamer;
      }
      if (IS_PAPA_WORKER) {
        global.onmessage = workerThreadReceivedMessage;
      }
      function stripBom(string) {
        if (string.charCodeAt(0) === 65279) {
          return string.slice(1);
        }
        return string;
      }
      function CsvToJson(_input, _config) {
        _config = _config || {};
        var dynamicTyping = _config.dynamicTyping || false;
        if (isFunction(dynamicTyping)) {
          _config.dynamicTypingFunction = dynamicTyping;
          dynamicTyping = {};
        }
        _config.dynamicTyping = dynamicTyping;
        _config.transform = isFunction(_config.transform) ? _config.transform : false;
        if (_config.downloadTimeout !== void 0) {
          var downloadTimeout = parseInt(_config.downloadTimeout);
          if (isNaN(downloadTimeout)) {
            throw new Error("Config downloadTimeout value (" + _config.downloadTimeout + ") not parsable by parseInt(val).");
          }
          _config.downloadTimeout = downloadTimeout;
        }
        if (_config.worker && Papa2.WORKERS_SUPPORTED) {
          var w = newWorker();
          w.userStep = _config.step;
          w.userChunk = _config.chunk;
          w.userComplete = _config.complete;
          w.userError = _config.error;
          _config.step = isFunction(_config.step);
          _config.chunk = isFunction(_config.chunk);
          _config.complete = isFunction(_config.complete);
          _config.error = isFunction(_config.error);
          delete _config.worker;
          w.postMessage({
            input: _input,
            config: _config,
            workerId: w.id
          });
          return;
        }
        var streamer = null;
        if (_input === Papa2.NODE_STREAM_INPUT && typeof PAPA_BROWSER_CONTEXT === "undefined") {
          streamer = new DuplexStreamStreamer(_config);
          return streamer.getStream();
        } else if (typeof _input === "string") {
          _input = stripBom(_input);
          if (_config.download)
            streamer = new NetworkStreamer(_config);
          else
            streamer = new StringStreamer(_config);
        } else if (_input.readable === true && isFunction(_input.read) && isFunction(_input.on)) {
          streamer = new ReadableStreamStreamer(_config);
        } else if (global.File && _input instanceof File || _input instanceof Object)
          streamer = new FileStreamer(_config);
        return streamer.stream(_input);
      }
      function JsonToCsv(_input, _config) {
        var _quotes = false;
        var _writeHeader = true;
        var _delimiter = ",";
        var _newline = "\r\n";
        var _quoteChar = '"';
        var _escapedQuote = _quoteChar + _quoteChar;
        var _skipEmptyLines = false;
        var _columns = null;
        var _escapeFormulae = false;
        unpackConfig();
        var quoteCharRegex = new RegExp(escapeRegExp(_quoteChar), "g");
        if (typeof _input === "string")
          _input = JSON.parse(_input);
        if (Array.isArray(_input)) {
          if (!_input.length)
            return serialize(_columns, _input, _skipEmptyLines);
          else if (Array.isArray(_input[0]))
            return serialize(null, _input, _skipEmptyLines);
          else if (typeof _input[0] === "object")
            return serialize(_columns || Object.keys(_input[0]), _input, _skipEmptyLines);
        } else if (typeof _input === "object") {
          if (typeof _input.data === "string")
            _input.data = JSON.parse(_input.data);
          if (Array.isArray(_input.data)) {
            if (!_input.fields)
              _input.fields = _input.meta && _input.meta.fields || _columns;
            if (!_input.fields)
              _input.fields = Array.isArray(_input.data[0]) ? _input.fields : typeof _input.data[0] === "object" ? Object.keys(_input.data[0]) : [];
            if (!Array.isArray(_input.data[0]) && typeof _input.data[0] !== "object")
              _input.data = [_input.data];
          }
          return serialize(_input.fields || [], _input.data || [], _skipEmptyLines);
        }
        throw new Error("Unable to serialize unrecognized input");
        function unpackConfig() {
          if (typeof _config !== "object")
            return;
          if (typeof _config.delimiter === "string" && !Papa2.BAD_DELIMITERS.filter(function(value) {
            return _config.delimiter.indexOf(value) !== -1;
          }).length) {
            _delimiter = _config.delimiter;
          }
          if (typeof _config.quotes === "boolean" || typeof _config.quotes === "function" || Array.isArray(_config.quotes))
            _quotes = _config.quotes;
          if (typeof _config.skipEmptyLines === "boolean" || typeof _config.skipEmptyLines === "string")
            _skipEmptyLines = _config.skipEmptyLines;
          if (typeof _config.newline === "string")
            _newline = _config.newline;
          if (typeof _config.quoteChar === "string") {
            _quoteChar = _config.quoteChar;
            _escapedQuote = _quoteChar + _quoteChar;
          }
          if (typeof _config.header === "boolean")
            _writeHeader = _config.header;
          if (Array.isArray(_config.columns)) {
            if (_config.columns.length === 0) throw new Error("Option columns is empty");
            _columns = _config.columns;
          }
          if (_config.escapeChar !== void 0) {
            _escapedQuote = _config.escapeChar + _quoteChar;
          }
          if (_config.escapeFormulae instanceof RegExp) {
            _escapeFormulae = _config.escapeFormulae;
          } else if (typeof _config.escapeFormulae === "boolean" && _config.escapeFormulae) {
            _escapeFormulae = /^[=+\-@\t\r].*$/;
          }
        }
        function serialize(fields, data, skipEmptyLines) {
          var csv = "";
          if (typeof fields === "string")
            fields = JSON.parse(fields);
          if (typeof data === "string")
            data = JSON.parse(data);
          var hasHeader = Array.isArray(fields) && fields.length > 0;
          var dataKeyedByField = !Array.isArray(data[0]);
          if (hasHeader && _writeHeader) {
            for (var i = 0; i < fields.length; i++) {
              if (i > 0)
                csv += _delimiter;
              csv += safe(fields[i], i);
            }
            if (data.length > 0)
              csv += _newline;
          }
          for (var row = 0; row < data.length; row++) {
            var maxCol = hasHeader ? fields.length : data[row].length;
            var emptyLine = false;
            var nullLine = hasHeader ? Object.keys(data[row]).length === 0 : data[row].length === 0;
            if (skipEmptyLines && !hasHeader) {
              emptyLine = skipEmptyLines === "greedy" ? data[row].join("").trim() === "" : data[row].length === 1 && (data[row][0] === null || data[row][0] === void 0 || data[row][0].length === 0);
            }
            if (skipEmptyLines === "greedy" && hasHeader) {
              var line = [];
              for (var c = 0; c < maxCol; c++) {
                var cx = dataKeyedByField ? fields[c] : c;
                line.push(data[row][cx]);
              }
              emptyLine = line.join("").trim() === "";
            }
            if (!emptyLine) {
              for (var col = 0; col < maxCol; col++) {
                if (col > 0 && !nullLine)
                  csv += _delimiter;
                var colIdx = hasHeader && dataKeyedByField ? fields[col] : col;
                csv += safe(data[row][colIdx], col);
              }
              if (row < data.length - 1 && (!skipEmptyLines || maxCol > 0 && !nullLine)) {
                csv += _newline;
              }
            }
          }
          return csv;
        }
        function safe(str, col) {
          if (typeof str === "undefined" || str === null)
            return "";
          if (str.constructor === Date) {
            if (isNaN(str.getTime()))
              return "";
            return str.toISOString();
          }
          var needsQuotes = false;
          var strValue = str.toString();
          if (_escapeFormulae && typeof str !== "number" && typeof str !== "bigint" && typeof str !== "boolean" && _escapeFormulae.test(strValue)) {
            strValue = "'" + strValue;
            str = strValue;
            needsQuotes = true;
          }
          var escapedQuoteStr = strValue.replace(quoteCharRegex, _escapedQuote);
          needsQuotes = needsQuotes || _quotes === true || typeof _quotes === "function" && _quotes(str, col) || Array.isArray(_quotes) && _quotes[col] || hasAny(escapedQuoteStr, Papa2.BAD_DELIMITERS) || escapedQuoteStr.indexOf(_delimiter) > -1 || strValue.indexOf(_quoteChar) > -1 || escapedQuoteStr.charAt(0) === " " || escapedQuoteStr.charAt(escapedQuoteStr.length - 1) === " ";
          return needsQuotes ? _quoteChar + escapedQuoteStr + _quoteChar : escapedQuoteStr;
        }
        function hasAny(str, substrings) {
          for (var i = 0; i < substrings.length; i++)
            if (str.indexOf(substrings[i]) > -1)
              return true;
          return false;
        }
      }
      function ChunkStreamer(config) {
        this._handle = null;
        this._finished = false;
        this._completed = false;
        this._halted = false;
        this._input = null;
        this._baseIndex = 0;
        this._partialLine = "";
        this._rowCount = 0;
        this._start = 0;
        this._nextChunk = null;
        this.isFirstChunk = true;
        this._completeResults = {
          data: [],
          errors: [],
          meta: {}
        };
        replaceConfig.call(this, config);
        this.parseChunk = function(chunk, isFakeChunk) {
          const skipFirstNLines = parseInt(this._config.skipFirstNLines) || 0;
          if (this.isFirstChunk && skipFirstNLines > 0) {
            let _newline = this._config.newline;
            if (!_newline) {
              const quoteChar = this._config.quoteChar || '"';
              _newline = this._handle.guessLineEndings(chunk, quoteChar);
            }
            const splitChunk = chunk.split(_newline);
            chunk = [...splitChunk.slice(skipFirstNLines)].join(_newline);
          }
          if (this.isFirstChunk && isFunction(this._config.beforeFirstChunk)) {
            var modifiedChunk = this._config.beforeFirstChunk(chunk);
            if (modifiedChunk !== void 0)
              chunk = modifiedChunk;
          }
          this.isFirstChunk = false;
          this._halted = false;
          var aggregate = this._partialLine + chunk;
          this._partialLine = "";
          var results = this._handle.parse(aggregate, this._baseIndex, !this._finished);
          if (this._handle.paused() || this._handle.aborted()) {
            this._halted = true;
            return;
          }
          var lastIndex = results.meta.cursor;
          if (!this._finished) {
            this._partialLine = aggregate.substring(lastIndex - this._baseIndex);
            this._baseIndex = lastIndex;
          }
          if (results && results.data)
            this._rowCount += results.data.length;
          var finishedIncludingPreview = this._finished || this._config.preview && this._rowCount >= this._config.preview;
          if (IS_PAPA_WORKER) {
            global.postMessage({
              results,
              workerId: Papa2.WORKER_ID,
              finished: finishedIncludingPreview
            });
          } else if (isFunction(this._config.chunk) && !isFakeChunk) {
            this._config.chunk(results, this._handle);
            if (this._handle.paused() || this._handle.aborted()) {
              this._halted = true;
              return;
            }
            results = void 0;
            this._completeResults = void 0;
          }
          if (!this._config.step && !this._config.chunk) {
            this._completeResults.data = this._completeResults.data.concat(results.data);
            this._completeResults.errors = this._completeResults.errors.concat(results.errors);
            this._completeResults.meta = results.meta;
          }
          if (!this._completed && finishedIncludingPreview && isFunction(this._config.complete) && (!results || !results.meta.aborted)) {
            this._config.complete(this._completeResults, this._input);
            this._completed = true;
          }
          if (!finishedIncludingPreview && (!results || !results.meta.paused))
            this._nextChunk();
          return results;
        };
        this._sendError = function(error) {
          if (isFunction(this._config.error))
            this._config.error(error);
          else if (IS_PAPA_WORKER && this._config.error) {
            global.postMessage({
              workerId: Papa2.WORKER_ID,
              error,
              finished: false
            });
          }
        };
        function replaceConfig(config2) {
          var configCopy = copy(config2);
          configCopy.chunkSize = parseInt(configCopy.chunkSize);
          if (!config2.step && !config2.chunk)
            configCopy.chunkSize = null;
          this._handle = new ParserHandle(configCopy);
          this._handle.streamer = this;
          this._config = configCopy;
        }
      }
      function NetworkStreamer(config) {
        config = config || {};
        if (!config.chunkSize)
          config.chunkSize = Papa2.RemoteChunkSize;
        ChunkStreamer.call(this, config);
        var xhr;
        if (IS_WORKER) {
          this._nextChunk = function() {
            this._readChunk();
            this._chunkLoaded();
          };
        } else {
          this._nextChunk = function() {
            this._readChunk();
          };
        }
        this.stream = function(url) {
          this._input = url;
          this._nextChunk();
        };
        this._readChunk = function() {
          if (this._finished) {
            this._chunkLoaded();
            return;
          }
          xhr = new XMLHttpRequest();
          if (this._config.withCredentials) {
            xhr.withCredentials = this._config.withCredentials;
          }
          if (!IS_WORKER) {
            xhr.onload = bindFunction(this._chunkLoaded, this);
            xhr.onerror = bindFunction(this._chunkError, this);
          }
          xhr.ontimeout = bindFunction(this._chunkTimeout, this);
          xhr.open(this._config.downloadRequestBody ? "POST" : "GET", this._input, !IS_WORKER);
          if (this._config.downloadTimeout && !IS_WORKER) {
            xhr.timeout = this._config.downloadTimeout;
          }
          if (this._config.downloadRequestHeaders) {
            var headers = this._config.downloadRequestHeaders;
            for (var headerName in headers) {
              xhr.setRequestHeader(headerName, headers[headerName]);
            }
          }
          if (this._config.chunkSize) {
            var end = this._start + this._config.chunkSize - 1;
            xhr.setRequestHeader("Range", "bytes=" + this._start + "-" + end);
          }
          try {
            xhr.send(this._config.downloadRequestBody);
          } catch (err) {
            this._chunkError(err.message);
          }
          if (IS_WORKER && xhr.status === 0)
            this._chunkError();
        };
        this._chunkLoaded = function() {
          if (xhr.readyState !== 4)
            return;
          if (xhr.status < 200 || xhr.status >= 400) {
            this._chunkError();
            return;
          }
          this._start += this._config.chunkSize ? this._config.chunkSize : xhr.responseText.length;
          this._finished = !this._config.chunkSize || this._start >= getFileSize(xhr);
          this.parseChunk(xhr.responseText);
        };
        this._chunkError = function(errorMessage) {
          var errorText = xhr.statusText || errorMessage;
          this._sendError(new Error(errorText));
        };
        this._chunkTimeout = function() {
          this._chunkError("Request timed out after " + this._config.downloadTimeout + "ms");
        };
        function getFileSize(xhr2) {
          var contentRange = xhr2.getResponseHeader("Content-Range");
          if (contentRange === null) {
            return -1;
          }
          return parseInt(contentRange.substring(contentRange.lastIndexOf("/") + 1));
        }
      }
      NetworkStreamer.prototype = Object.create(ChunkStreamer.prototype);
      NetworkStreamer.prototype.constructor = NetworkStreamer;
      function FileStreamer(config) {
        config = config || {};
        if (!config.chunkSize)
          config.chunkSize = Papa2.LocalChunkSize;
        ChunkStreamer.call(this, config);
        var reader, slice;
        var usingAsyncReader = typeof FileReader !== "undefined";
        this.stream = function(file) {
          this._input = file;
          slice = file.slice || file.webkitSlice || file.mozSlice;
          if (usingAsyncReader) {
            reader = new FileReader();
            reader.onload = bindFunction(this._chunkLoaded, this);
            reader.onerror = bindFunction(this._chunkError, this);
          } else
            reader = new FileReaderSync();
          this._nextChunk();
        };
        this._nextChunk = function() {
          if (!this._finished && (!this._config.preview || this._rowCount < this._config.preview))
            this._readChunk();
        };
        this._readChunk = function() {
          var input = this._input;
          if (this._config.chunkSize) {
            var end = Math.min(this._start + this._config.chunkSize, this._input.size);
            input = slice.call(input, this._start, end);
          }
          var txt = reader.readAsText(input, this._config.encoding);
          if (!usingAsyncReader)
            this._chunkLoaded({ target: { result: txt } });
        };
        this._chunkLoaded = function(event) {
          this._start += this._config.chunkSize;
          this._finished = !this._config.chunkSize || this._start >= this._input.size;
          this.parseChunk(event.target.result);
        };
        this._chunkError = function() {
          this._sendError(reader.error);
        };
      }
      FileStreamer.prototype = Object.create(ChunkStreamer.prototype);
      FileStreamer.prototype.constructor = FileStreamer;
      function StringStreamer(config) {
        config = config || {};
        ChunkStreamer.call(this, config);
        var remaining;
        this.stream = function(s) {
          remaining = s;
          return this._nextChunk();
        };
        this._nextChunk = function() {
          if (this._finished) return;
          var size = this._config.chunkSize;
          var chunk;
          if (size) {
            chunk = remaining.substring(0, size);
            remaining = remaining.substring(size);
          } else {
            chunk = remaining;
            remaining = "";
          }
          this._finished = !remaining;
          return this.parseChunk(chunk);
        };
      }
      StringStreamer.prototype = Object.create(StringStreamer.prototype);
      StringStreamer.prototype.constructor = StringStreamer;
      function ReadableStreamStreamer(config) {
        config = config || {};
        ChunkStreamer.call(this, config);
        var queue = [];
        var parseOnData = true;
        var streamHasEnded = false;
        this.pause = function() {
          ChunkStreamer.prototype.pause.apply(this, arguments);
          this._input.pause();
        };
        this.resume = function() {
          ChunkStreamer.prototype.resume.apply(this, arguments);
          this._input.resume();
        };
        this.stream = function(stream) {
          this._input = stream;
          this._input.on("data", this._streamData);
          this._input.on("end", this._streamEnd);
          this._input.on("error", this._streamError);
        };
        this._checkIsFinished = function() {
          if (streamHasEnded && queue.length === 1) {
            this._finished = true;
          }
        };
        this._nextChunk = function() {
          this._checkIsFinished();
          if (queue.length) {
            this.parseChunk(queue.shift());
          } else {
            parseOnData = true;
          }
        };
        this._streamData = bindFunction(function(chunk) {
          try {
            queue.push(typeof chunk === "string" ? chunk : chunk.toString(this._config.encoding));
            if (parseOnData) {
              parseOnData = false;
              this._checkIsFinished();
              this.parseChunk(queue.shift());
            }
          } catch (error) {
            this._streamError(error);
          }
        }, this);
        this._streamError = bindFunction(function(error) {
          this._streamCleanUp();
          this._sendError(error);
        }, this);
        this._streamEnd = bindFunction(function() {
          this._streamCleanUp();
          streamHasEnded = true;
          this._streamData("");
        }, this);
        this._streamCleanUp = bindFunction(function() {
          this._input.removeListener("data", this._streamData);
          this._input.removeListener("end", this._streamEnd);
          this._input.removeListener("error", this._streamError);
        }, this);
      }
      ReadableStreamStreamer.prototype = Object.create(ChunkStreamer.prototype);
      ReadableStreamStreamer.prototype.constructor = ReadableStreamStreamer;
      function DuplexStreamStreamer(_config) {
        var Duplex = __require("stream").Duplex;
        var config = copy(_config);
        var parseOnWrite = true;
        var writeStreamHasFinished = false;
        var parseCallbackQueue = [];
        var stream = null;
        this._onCsvData = function(results) {
          var data = results.data;
          if (!stream.push(data) && !this._handle.paused()) {
            this._handle.pause();
          }
        };
        this._onCsvComplete = function() {
          stream.push(null);
        };
        config.step = bindFunction(this._onCsvData, this);
        config.complete = bindFunction(this._onCsvComplete, this);
        ChunkStreamer.call(this, config);
        this._nextChunk = function() {
          if (writeStreamHasFinished && parseCallbackQueue.length === 1) {
            this._finished = true;
          }
          if (parseCallbackQueue.length) {
            parseCallbackQueue.shift()();
          } else {
            parseOnWrite = true;
          }
        };
        this._addToParseQueue = function(chunk, callback) {
          parseCallbackQueue.push(bindFunction(function() {
            this.parseChunk(typeof chunk === "string" ? chunk : chunk.toString(config.encoding));
            if (isFunction(callback)) {
              return callback();
            }
          }, this));
          if (parseOnWrite) {
            parseOnWrite = false;
            this._nextChunk();
          }
        };
        this._onRead = function() {
          if (this._handle.paused()) {
            this._handle.resume();
          }
        };
        this._onWrite = function(chunk, encoding, callback) {
          this._addToParseQueue(chunk, callback);
        };
        this._onWriteComplete = function() {
          writeStreamHasFinished = true;
          this._addToParseQueue("");
        };
        this.getStream = function() {
          return stream;
        };
        stream = new Duplex({
          readableObjectMode: true,
          decodeStrings: false,
          read: bindFunction(this._onRead, this),
          write: bindFunction(this._onWrite, this)
        });
        stream.once("finish", bindFunction(this._onWriteComplete, this));
      }
      if (typeof PAPA_BROWSER_CONTEXT === "undefined") {
        DuplexStreamStreamer.prototype = Object.create(ChunkStreamer.prototype);
        DuplexStreamStreamer.prototype.constructor = DuplexStreamStreamer;
      }
      function ParserHandle(_config) {
        var MAX_FLOAT = Math.pow(2, 53);
        var MIN_FLOAT = -MAX_FLOAT;
        var FLOAT = /^\s*-?(\d+\.?|\.\d+|\d+\.\d+)([eE][-+]?\d+)?\s*$/;
        var ISO_DATE = /^((\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d\.\d+([+-][0-2]\d:[0-5]\d|Z))|(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d([+-][0-2]\d:[0-5]\d|Z))|(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d([+-][0-2]\d:[0-5]\d|Z)))$/;
        var self2 = this;
        var _stepCounter = 0;
        var _rowCounter = 0;
        var _input;
        var _parser;
        var _paused = false;
        var _aborted = false;
        var _delimiterError;
        var _fields = [];
        var _results = {
          // The last results returned from the parser
          data: [],
          errors: [],
          meta: {}
        };
        if (isFunction(_config.step)) {
          var userStep = _config.step;
          _config.step = function(results) {
            _results = results;
            if (needsHeaderRow())
              processResults();
            else {
              processResults();
              if (_results.data.length === 0)
                return;
              _stepCounter += results.data.length;
              if (_config.preview && _stepCounter > _config.preview)
                _parser.abort();
              else {
                _results.data = _results.data[0];
                userStep(_results, self2);
              }
            }
          };
        }
        this.parse = function(input, baseIndex, ignoreLastRow) {
          var quoteChar = _config.quoteChar || '"';
          if (!_config.newline)
            _config.newline = this.guessLineEndings(input, quoteChar);
          _delimiterError = false;
          if (!_config.delimiter) {
            var delimGuess = guessDelimiter(input, _config.newline, _config.skipEmptyLines, _config.comments, _config.delimitersToGuess);
            if (delimGuess.successful)
              _config.delimiter = delimGuess.bestDelimiter;
            else {
              _delimiterError = true;
              _config.delimiter = Papa2.DefaultDelimiter;
            }
            _results.meta.delimiter = _config.delimiter;
          } else if (isFunction(_config.delimiter)) {
            _config.delimiter = _config.delimiter(input);
            _results.meta.delimiter = _config.delimiter;
          }
          var parserConfig = copy(_config);
          parserConfig.header = needsHeaderRow();
          if (_config.preview && _config.header)
            parserConfig.preview++;
          _input = input;
          _parser = new Parser(parserConfig);
          _results = _parser.parse(_input, baseIndex, ignoreLastRow);
          processResults();
          return _paused ? { meta: { paused: true } } : _results || { meta: { paused: false } };
        };
        this.paused = function() {
          return _paused;
        };
        this.pause = function() {
          _paused = true;
          _parser.abort();
          _input = isFunction(_config.chunk) ? "" : _input.substring(_parser.getCharIndex());
        };
        this.resume = function() {
          if (self2.streamer._halted) {
            _paused = false;
            self2.streamer.parseChunk(_input, true);
          } else {
            setTimeout(self2.resume, 3);
          }
        };
        this.aborted = function() {
          return _aborted;
        };
        this.abort = function() {
          _aborted = true;
          _parser.abort();
          _results.meta.aborted = true;
          if (isFunction(_config.complete))
            _config.complete(_results);
          _input = "";
        };
        this.guessLineEndings = function(input, quoteChar) {
          input = input.substring(0, 1024 * 1024);
          var re = new RegExp(escapeRegExp(quoteChar) + "([^]*?)" + escapeRegExp(quoteChar), "gm");
          input = input.replace(re, "");
          var r = input.split("\r");
          var n = input.split("\n");
          var nAppearsFirst = n.length > 1 && n[0].length < r[0].length;
          if (r.length === 1 || nAppearsFirst)
            return "\n";
          var numWithN = 0;
          for (var i = 0; i < r.length; i++) {
            if (r[i][0] === "\n")
              numWithN++;
          }
          return numWithN >= r.length / 2 ? "\r\n" : "\r";
        };
        function testEmptyLine(s) {
          return _config.skipEmptyLines === "greedy" ? s.join("").trim() === "" : s.length === 1 && s[0].length === 0;
        }
        function testFloat(s) {
          if (FLOAT.test(s)) {
            var floatValue = parseFloat(s);
            if (floatValue > MIN_FLOAT && floatValue < MAX_FLOAT) {
              return true;
            }
          }
          return false;
        }
        function processResults() {
          if (_results && _delimiterError) {
            addError("Delimiter", "UndetectableDelimiter", "Unable to auto-detect delimiting character; defaulted to '" + Papa2.DefaultDelimiter + "'");
            _delimiterError = false;
          }
          if (_config.skipEmptyLines) {
            _results.data = _results.data.filter(function(d) {
              return !testEmptyLine(d);
            });
          }
          if (needsHeaderRow())
            fillHeaderFields();
          return applyHeaderAndDynamicTypingAndTransformation();
        }
        function needsHeaderRow() {
          return _config.header && _fields.length === 0;
        }
        function fillHeaderFields() {
          if (!_results)
            return;
          function addHeader(header) {
            _fields.push(header);
          }
          if (Array.isArray(_results.data[0])) {
            for (var i = 0; needsHeaderRow() && i < _results.data.length; i++)
              _results.data[i].forEach(addHeader);
            _results.data.splice(0, 1);
          } else
            _results.data.forEach(addHeader);
        }
        function shouldApplyDynamicTyping(field) {
          if (_config.dynamicTypingFunction && _config.dynamicTyping[field] === void 0) {
            _config.dynamicTyping[field] = _config.dynamicTypingFunction(field);
          }
          return (_config.dynamicTyping[field] || _config.dynamicTyping) === true;
        }
        function parseDynamic(field, value) {
          if (shouldApplyDynamicTyping(field)) {
            if (value === "true" || value === "TRUE")
              return true;
            else if (value === "false" || value === "FALSE")
              return false;
            else if (testFloat(value))
              return parseFloat(value);
            else if (ISO_DATE.test(value))
              return new Date(value);
            else
              return value === "" ? null : value;
          }
          return value;
        }
        function applyHeaderAndDynamicTypingAndTransformation() {
          if (!_results || !_config.header && !_config.dynamicTyping && !_config.transform)
            return _results;
          function processRow(rowSource, i) {
            var row = _config.header ? {} : [];
            var j;
            for (j = 0; j < rowSource.length; j++) {
              var field = j;
              var value = rowSource[j];
              if (_config.header)
                field = j >= _fields.length ? "__parsed_extra" : _fields[j];
              if (_config.transform)
                value = _config.transform(value, field);
              value = parseDynamic(field, value);
              if (field === "__parsed_extra") {
                row[field] = row[field] || [];
                row[field].push(value);
              } else
                row[field] = value;
            }
            if (_config.header) {
              if (j > _fields.length)
                addError("FieldMismatch", "TooManyFields", "Too many fields: expected " + _fields.length + " fields but parsed " + j, _rowCounter + i);
              else if (j < _fields.length)
                addError("FieldMismatch", "TooFewFields", "Too few fields: expected " + _fields.length + " fields but parsed " + j, _rowCounter + i);
            }
            return row;
          }
          var incrementBy = 1;
          if (!_results.data.length || Array.isArray(_results.data[0])) {
            _results.data = _results.data.map(processRow);
            incrementBy = _results.data.length;
          } else
            _results.data = processRow(_results.data, 0);
          if (_config.header && _results.meta)
            _results.meta.fields = _fields;
          _rowCounter += incrementBy;
          return _results;
        }
        function guessDelimiter(input, newline, skipEmptyLines, comments, delimitersToGuess) {
          var bestDelim, bestDelta, fieldCountPrevRow, maxFieldCount;
          delimitersToGuess = delimitersToGuess || [",", "	", "|", ";", Papa2.RECORD_SEP, Papa2.UNIT_SEP];
          for (var i = 0; i < delimitersToGuess.length; i++) {
            var delim = delimitersToGuess[i];
            var delta = 0, avgFieldCount = 0, emptyLinesCount = 0;
            fieldCountPrevRow = void 0;
            var preview = new Parser({
              comments,
              delimiter: delim,
              newline,
              preview: 10
            }).parse(input);
            for (var j = 0; j < preview.data.length; j++) {
              if (skipEmptyLines && testEmptyLine(preview.data[j])) {
                emptyLinesCount++;
                continue;
              }
              var fieldCount = preview.data[j].length;
              avgFieldCount += fieldCount;
              if (typeof fieldCountPrevRow === "undefined") {
                fieldCountPrevRow = fieldCount;
                continue;
              } else if (fieldCount > 0) {
                delta += Math.abs(fieldCount - fieldCountPrevRow);
                fieldCountPrevRow = fieldCount;
              }
            }
            if (preview.data.length > 0)
              avgFieldCount /= preview.data.length - emptyLinesCount;
            if (avgFieldCount > 1.99 && (typeof bestDelta === "undefined" || delta < bestDelta || delta === bestDelta && avgFieldCount > maxFieldCount)) {
              bestDelta = delta;
              bestDelim = delim;
              maxFieldCount = avgFieldCount;
            }
          }
          _config.delimiter = bestDelim;
          return {
            successful: !!bestDelim,
            bestDelimiter: bestDelim
          };
        }
        function addError(type, code, msg, row) {
          var error = {
            type,
            code,
            message: msg
          };
          if (row !== void 0) {
            error.row = row;
          }
          _results.errors.push(error);
        }
      }
      function escapeRegExp(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      }
      function Parser(config) {
        config = config || {};
        var delim = config.delimiter;
        var newline = config.newline;
        var comments = config.comments;
        var step = config.step;
        var preview = config.preview;
        var fastMode = config.fastMode;
        var quoteChar;
        var renamedHeaders = null;
        var headerParsed = false;
        if (config.quoteChar === void 0 || config.quoteChar === null) {
          quoteChar = '"';
        } else {
          quoteChar = config.quoteChar;
        }
        var escapeChar = quoteChar;
        if (config.escapeChar !== void 0) {
          escapeChar = config.escapeChar;
        }
        if (typeof delim !== "string" || Papa2.BAD_DELIMITERS.indexOf(delim) > -1)
          delim = ",";
        if (comments === delim)
          throw new Error("Comment character same as delimiter");
        else if (comments === true)
          comments = "#";
        else if (typeof comments !== "string" || Papa2.BAD_DELIMITERS.indexOf(comments) > -1)
          comments = false;
        if (newline !== "\n" && newline !== "\r" && newline !== "\r\n")
          newline = "\n";
        var cursor = 0;
        var aborted = false;
        this.parse = function(input, baseIndex, ignoreLastRow) {
          if (typeof input !== "string")
            throw new Error("Input must be a string");
          var inputLen = input.length, delimLen = delim.length, newlineLen = newline.length, commentsLen = comments.length;
          var stepIsFunction = isFunction(step);
          cursor = 0;
          var data = [], errors = [], row = [], lastCursor = 0;
          if (!input)
            return returnable();
          if (fastMode || fastMode !== false && input.indexOf(quoteChar) === -1) {
            var rows = input.split(newline);
            for (var i = 0; i < rows.length; i++) {
              row = rows[i];
              cursor += row.length;
              if (i !== rows.length - 1)
                cursor += newline.length;
              else if (ignoreLastRow)
                return returnable();
              if (comments && row.substring(0, commentsLen) === comments)
                continue;
              if (stepIsFunction) {
                data = [];
                pushRow(row.split(delim));
                doStep();
                if (aborted)
                  return returnable();
              } else
                pushRow(row.split(delim));
              if (preview && i >= preview) {
                data = data.slice(0, preview);
                return returnable(true);
              }
            }
            return returnable();
          }
          var nextDelim = input.indexOf(delim, cursor);
          var nextNewline = input.indexOf(newline, cursor);
          var quoteCharRegex = new RegExp(escapeRegExp(escapeChar) + escapeRegExp(quoteChar), "g");
          var quoteSearch = input.indexOf(quoteChar, cursor);
          for (; ; ) {
            if (input[cursor] === quoteChar) {
              quoteSearch = cursor;
              cursor++;
              for (; ; ) {
                quoteSearch = input.indexOf(quoteChar, quoteSearch + 1);
                if (quoteSearch === -1) {
                  if (!ignoreLastRow) {
                    errors.push({
                      type: "Quotes",
                      code: "MissingQuotes",
                      message: "Quoted field unterminated",
                      row: data.length,
                      // row has yet to be inserted
                      index: cursor
                    });
                  }
                  return finish();
                }
                if (quoteSearch === inputLen - 1) {
                  var value = input.substring(cursor, quoteSearch).replace(quoteCharRegex, quoteChar);
                  return finish(value);
                }
                if (quoteChar === escapeChar && input[quoteSearch + 1] === escapeChar) {
                  quoteSearch++;
                  continue;
                }
                if (quoteChar !== escapeChar && quoteSearch !== 0 && input[quoteSearch - 1] === escapeChar) {
                  continue;
                }
                if (nextDelim !== -1 && nextDelim < quoteSearch + 1) {
                  nextDelim = input.indexOf(delim, quoteSearch + 1);
                }
                if (nextNewline !== -1 && nextNewline < quoteSearch + 1) {
                  nextNewline = input.indexOf(newline, quoteSearch + 1);
                }
                var checkUpTo = nextNewline === -1 ? nextDelim : Math.min(nextDelim, nextNewline);
                var spacesBetweenQuoteAndDelimiter = extraSpaces(checkUpTo);
                if (input.substr(quoteSearch + 1 + spacesBetweenQuoteAndDelimiter, delimLen) === delim) {
                  row.push(input.substring(cursor, quoteSearch).replace(quoteCharRegex, quoteChar));
                  cursor = quoteSearch + 1 + spacesBetweenQuoteAndDelimiter + delimLen;
                  if (input[quoteSearch + 1 + spacesBetweenQuoteAndDelimiter + delimLen] !== quoteChar) {
                    quoteSearch = input.indexOf(quoteChar, cursor);
                  }
                  if (nextDelim !== -1 && nextDelim < cursor)
                    nextDelim = input.indexOf(delim, cursor);
                  if (nextNewline !== -1 && nextNewline < cursor)
                    nextNewline = input.indexOf(newline, cursor);
                  break;
                }
                var spacesBetweenQuoteAndNewLine = extraSpaces(nextNewline);
                if (input.substring(quoteSearch + 1 + spacesBetweenQuoteAndNewLine, quoteSearch + 1 + spacesBetweenQuoteAndNewLine + newlineLen) === newline) {
                  row.push(input.substring(cursor, quoteSearch).replace(quoteCharRegex, quoteChar));
                  saveRow(quoteSearch + 1 + spacesBetweenQuoteAndNewLine + newlineLen);
                  if (nextDelim !== -1 && nextDelim < cursor)
                    nextDelim = input.indexOf(delim, cursor);
                  quoteSearch = input.indexOf(quoteChar, cursor);
                  if (stepIsFunction) {
                    doStep();
                    if (aborted)
                      return returnable();
                  }
                  if (preview && data.length >= preview)
                    return returnable(true);
                  break;
                }
                errors.push({
                  type: "Quotes",
                  code: "InvalidQuotes",
                  message: "Trailing quote on quoted field is malformed",
                  row: data.length,
                  // row has yet to be inserted
                  index: cursor
                });
                quoteSearch++;
                continue;
              }
              continue;
            }
            if (comments && row.length === 0 && input.substring(cursor, cursor + commentsLen) === comments) {
              if (nextNewline === -1)
                return returnable();
              cursor = nextNewline + newlineLen;
              nextNewline = input.indexOf(newline, cursor);
              if (nextDelim !== -1 && nextDelim < cursor)
                nextDelim = input.indexOf(delim, cursor);
              continue;
            }
            if (nextDelim !== -1 && (nextDelim < nextNewline || nextNewline === -1)) {
              row.push(input.substring(cursor, nextDelim));
              cursor = nextDelim + delimLen;
              nextDelim = input.indexOf(delim, cursor);
              continue;
            }
            if (nextNewline !== -1) {
              row.push(input.substring(cursor, nextNewline));
              saveRow(nextNewline + newlineLen);
              if (stepIsFunction) {
                doStep();
                if (aborted)
                  return returnable();
              }
              if (preview && data.length >= preview)
                return returnable(true);
              continue;
            }
            break;
          }
          return finish();
          function pushRow(row2) {
            data.push(row2);
            lastCursor = cursor;
          }
          function extraSpaces(index) {
            var spaceLength = 0;
            if (index !== -1) {
              var textBetweenClosingQuoteAndIndex = input.substring(quoteSearch + 1, index);
              if (textBetweenClosingQuoteAndIndex && textBetweenClosingQuoteAndIndex.trim() === "") {
                spaceLength = textBetweenClosingQuoteAndIndex.length;
              }
            }
            return spaceLength;
          }
          function finish(value2) {
            if (ignoreLastRow)
              return returnable();
            if (typeof value2 === "undefined")
              value2 = input.substring(cursor);
            row.push(value2);
            cursor = inputLen;
            pushRow(row);
            if (stepIsFunction)
              doStep();
            return returnable();
          }
          function saveRow(newCursor) {
            cursor = newCursor;
            pushRow(row);
            row = [];
            nextNewline = input.indexOf(newline, cursor);
          }
          function returnable(stopped) {
            if (config.header && !baseIndex && data.length && !headerParsed) {
              const result = data[0];
              const headerCount = /* @__PURE__ */ Object.create(null);
              const usedHeaders = new Set(result);
              let duplicateHeaders = false;
              for (let i2 = 0; i2 < result.length; i2++) {
                let header = stripBom(result[i2]);
                if (isFunction(config.transformHeader))
                  header = config.transformHeader(header, i2);
                if (!headerCount[header]) {
                  headerCount[header] = 1;
                  result[i2] = header;
                } else {
                  let newHeader;
                  let suffixCount = headerCount[header];
                  do {
                    newHeader = `${header}_${suffixCount}`;
                    suffixCount++;
                  } while (usedHeaders.has(newHeader));
                  usedHeaders.add(newHeader);
                  result[i2] = newHeader;
                  headerCount[header]++;
                  duplicateHeaders = true;
                  if (renamedHeaders === null) {
                    renamedHeaders = {};
                  }
                  renamedHeaders[newHeader] = header;
                }
                usedHeaders.add(header);
              }
              if (duplicateHeaders) {
                console.warn("Duplicate headers found and renamed.");
              }
              headerParsed = true;
            }
            return {
              data,
              errors,
              meta: {
                delimiter: delim,
                linebreak: newline,
                aborted,
                truncated: !!stopped,
                cursor: lastCursor + (baseIndex || 0),
                renamedHeaders
              }
            };
          }
          function doStep() {
            step(returnable());
            data = [];
            errors = [];
          }
        };
        this.abort = function() {
          aborted = true;
        };
        this.getCharIndex = function() {
          return cursor;
        };
      }
      function newWorker() {
        if (!Papa2.WORKERS_SUPPORTED)
          return false;
        var workerUrl = getWorkerBlob();
        var w = new global.Worker(workerUrl);
        w.onmessage = mainThreadReceivedMessage;
        w.id = workerIdCounter++;
        workers[w.id] = w;
        return w;
      }
      function mainThreadReceivedMessage(e) {
        var msg = e.data;
        var worker = workers[msg.workerId];
        var aborted = false;
        if (msg.error)
          worker.userError(msg.error, msg.file);
        else if (msg.results && msg.results.data) {
          var abort = function() {
            aborted = true;
            completeWorker(msg.workerId, { data: [], errors: [], meta: { aborted: true } });
          };
          var handle = {
            abort,
            pause: notImplemented,
            resume: notImplemented
          };
          if (isFunction(worker.userStep)) {
            for (var i = 0; i < msg.results.data.length; i++) {
              worker.userStep({
                data: msg.results.data[i],
                errors: msg.results.errors,
                meta: msg.results.meta
              }, handle);
              if (aborted)
                break;
            }
            delete msg.results;
          } else if (isFunction(worker.userChunk)) {
            worker.userChunk(msg.results, handle, msg.file);
            delete msg.results;
          }
        }
        if (msg.finished && !aborted)
          completeWorker(msg.workerId, msg.results);
      }
      function completeWorker(workerId, results) {
        var worker = workers[workerId];
        if (isFunction(worker.userComplete))
          worker.userComplete(results);
        worker.terminate();
        delete workers[workerId];
      }
      function notImplemented() {
        throw new Error("Not implemented.");
      }
      function workerThreadReceivedMessage(e) {
        var msg = e.data;
        if (typeof Papa2.WORKER_ID === "undefined" && msg)
          Papa2.WORKER_ID = msg.workerId;
        if (typeof msg.input === "string") {
          global.postMessage({
            workerId: Papa2.WORKER_ID,
            results: Papa2.parse(msg.input, msg.config),
            finished: true
          });
        } else if (global.File && msg.input instanceof File || msg.input instanceof Object) {
          var results = Papa2.parse(msg.input, msg.config);
          if (results)
            global.postMessage({
              workerId: Papa2.WORKER_ID,
              results,
              finished: true
            });
        }
      }
      function copy(obj) {
        if (typeof obj !== "object" || obj === null)
          return obj;
        var cpy = Array.isArray(obj) ? [] : {};
        for (var key in obj)
          cpy[key] = copy(obj[key]);
        return cpy;
      }
      function bindFunction(f, self2) {
        return function() {
          f.apply(self2, arguments);
        };
      }
      function isFunction(func) {
        return typeof func === "function";
      }
      return Papa2;
    });
  }
});

// test/core.test.ts
import fs from "fs";
import path from "path";

// src/lib/csv.ts
var import_papaparse = __toESM(require_papaparse(), 1);
function normalizeTeamLabel(raw) {
  if (!raw) return "U";
  const s = raw.trim().toLowerCase();
  if (!s) return "U";
  if (/팀\s*a|team\s*a|\bhome\b|홈|우리|^a$|^1$/.test(s)) return "A";
  if (/팀\s*b|team\s*b|\baway\b|원정|상대|^b$|^0$/.test(s)) return "B";
  if (s.includes("\uBBF8\uBD84\uB958") || s.includes("unknown") || s.includes("none") || s === "-1") return "U";
  return "U";
}
function buildQuality(rows, labelCount, skipped = 0) {
  const idCount = /* @__PURE__ */ new Map();
  const frameSet = /* @__PURE__ */ new Set();
  const perFrame = /* @__PURE__ */ new Map();
  const teamCounts = { A: 0, B: 0, U: 0 };
  let confSum = 0;
  let minConf = 1;
  for (const r of rows) {
    idCount.set(r.id, (idCount.get(r.id) ?? 0) + 1);
    frameSet.add(r.frame);
    perFrame.set(r.frame, (perFrame.get(r.frame) ?? 0) + 1);
    teamCounts[r.team]++;
    confSum += r.conf;
    if (r.conf > 0 && r.conf < minConf) minConf = r.conf;
  }
  const frames = [...frameSet].sort((a, b) => a - b);
  let stepSum = 0;
  let stepN = 0;
  for (let i = 1; i < frames.length; i++) {
    const d = frames[i] - frames[i - 1];
    if (d > 0 && d < 400) {
      stepSum += d;
      stepN++;
    }
  }
  const step = stepN ? stepSum / stepN : 1;
  const expectedFrames = frames.length ? (frames[frames.length - 1] - frames[0]) / step + 1 : 0;
  const frameCoverage = expectedFrames ? Math.min(1, frames.length / expectedFrames) : 0;
  const frameSizes = [...perFrame.values()];
  const meanPerFrame = frameSizes.reduce((a, b) => a + b, 0) / (frameSizes.length || 1);
  const maxPerFrame = frameSizes.length ? Math.max(...frameSizes) : 0;
  const perIdCounts = [...idCount.values()].sort((a, b) => a - b);
  const medianPerId = perIdCounts.length ? perIdCounts[Math.floor(perIdCounts.length / 2)] : 0;
  const maxPerId = perIdCounts.length ? Math.max(...perIdCounts) : 0;
  const total = teamCounts.A + teamCounts.B + teamCounts.U;
  const bigger = Math.max(teamCounts.A, teamCounts.B);
  const teamBias = total ? Math.round(bigger / total * 100) : 0;
  const meanConf = rows.length ? confSum / rows.length : 0;
  const slotCoverage = Math.min(1, meanPerFrame / 22);
  const duration = rows.length ? rows[rows.length - 1].t - rows[0].t : 0;
  const warnings = [];
  if (frameCoverage < 0.9)
    warnings.push(
      `\uD504\uB808\uC784 \uCEE4\uBC84\uB9AC\uC9C0 ${(frameCoverage * 100).toFixed(1)}% \u2014 \uAC80\uCD9C\uC774 \uB04A\uAE34 \uD504\uB808\uC784\uC774 \uC788\uC2B5\uB2C8\uB2E4.`
    );
  if (slotCoverage < 0.75)
    warnings.push(
      `\uD504\uB808\uC784\uB2F9 \uD3C9\uADE0 ${meanPerFrame.toFixed(1)}\uBA85 \uAC80\uCD9C(22\uBA85 \uAE30\uC900 ${Math.round(slotCoverage * 100)}%) \u2014 \uD654\uBA74\uC5D0 \uBCF4\uC774\uB294 \uC120\uC218\uB97C \uB2E4 \uC7A1\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.`
    );
  if (teamBias >= 60)
    warnings.push(
      `\uD300 \uD3B8\uD5A5 ${teamBias}:${100 - teamBias} \u2014 \uD788\uD2B8\uB9F5\xB7\uC810\uC720\uAC00 \uB9CE\uC740 \uCABD\uC73C\uB85C \uCE58\uC6B0\uCCD0 \uBCF4\uC785\uB2C8\uB2E4. \uD300\uBCC4 \uC815\uADDC\uD654\uB85C \uBCF4\uC815\uD588\uC2B5\uB2C8\uB2E4.`
    );
  if (medianPerId < 30)
    warnings.push(
      `Track ID ${idCount.size.toLocaleString()}\uAC1C(\uAD00\uCE21 \uC911\uC559\uAC12 ${medianPerId}\uAC1C) \u2014 ID \uB2E8\uD3B8\uD654\uAC00 \uC2EC\uD574 \uAC1C\uC778 \uBD84\uC11D\uC740 \uC218\uB3D9 \uC2DD\uBCC4\uD45C\uAC00 \uD544\uC694\uD569\uB2C8\uB2E4.`
    );
  if (teamCounts.U > 0)
    warnings.push(`\uD300 \uBBF8\uBD84\uB958 ${teamCounts.U.toLocaleString()}\uD589 \u2014 \uD300 \uB77C\uBCA8\uC774 \uBE44\uC5B4 \uC788\uAC70\uB098 \uC54C \uC218 \uC5C6\uB294 \uAC12\uC785\uB2C8\uB2E4.`);
  if (skipped > 0) warnings.push(`\uC88C\uD45C\uAC00 \uBE44\uC5B4 \uC788\uC5B4 \uAC74\uB108\uB6F4 \uD589 ${skipped.toLocaleString()}\uAC1C.`);
  const labelDistribution = [...labelCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, count]) => ({ label, count }));
  return {
    rows: rows.length,
    frames: frames.length,
    trackIds: idCount.size,
    unclassifiedRows: teamCounts.U,
    medianPerId,
    maxPerId,
    meanPerFrame,
    maxPerFrame,
    meanConf,
    minConf: minConf === 1 ? 0 : minConf,
    teamCounts,
    teamBias,
    frameCoverage,
    slotCoverage,
    duration,
    labelDistribution,
    warnings
  };
}

// src/lib/metrics.ts
var PITCH_L = 105;
var PITCH_W = 68;
function aggTeam(points) {
  if (!points.length) return null;
  let minX = 1, maxX = 0, minY = 1, maxY = 0, sx = 0, sy = 0;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    sx += p.x;
    sy += p.y;
  }
  const n = points.length;
  const xs = points.map((p) => p.x * PITCH_L).sort((a, b) => a - b);
  let compact = 0;
  if (n >= 2) {
    const sample = n > 10 ? points.filter((_, i) => i % Math.ceil(n / 10) === 0) : points;
    let sum = 0;
    let cnt = 0;
    for (let i = 0; i < sample.length; i++) {
      for (let j = i + 1; j < sample.length; j++) {
        const dx = (sample[i].x - sample[j].x) * PITCH_L;
        const dy = (sample[i].y - sample[j].y) * PITCH_W;
        sum += Math.hypot(dx, dy);
        cnt++;
      }
    }
    compact = cnt ? sum / cnt : 0;
  }
  let lineGap = 0;
  if (xs.length >= 4) {
    for (let i = 1; i < xs.length; i++) lineGap = Math.max(lineGap, xs[i] - xs[i - 1]);
  }
  const deepest = xs.slice(0, Math.min(5, xs.length));
  const blockX = deepest.reduce((a, b) => a + b, 0) / (deepest.length || 1);
  return {
    n,
    width: (maxX - minX) * PITCH_L,
    depth: (maxY - minY) * PITCH_W,
    cx: sx / n * PITCH_L,
    cy: sy / n * PITCH_W,
    compact,
    lineGap,
    blockX,
    blockLow: deepest[0] ?? 0,
    blockHigh: deepest[deepest.length - 1] ?? 0
  };
}
function buildIndex(rows, bucketSec = 30) {
  const frames = [];
  const aggs = [];
  let i = 0;
  while (i < rows.length) {
    const key = rows[i].frame;
    const t = rows[i].t;
    const start = i;
    const grouped = [];
    while (i < rows.length && rows[i].frame === key) {
      grouped.push(rows[i]);
      i++;
    }
    frames.push({ t, start, end: i });
    aggs.push({
      t,
      A: aggTeam(grouped.filter((p) => p.team === "A")),
      B: aggTeam(grouped.filter((p) => p.team === "B")),
      U: aggTeam(grouped.filter((p) => p.team === "U"))
    });
  }
  const duration = rows.length ? rows[rows.length - 1].t - rows[0].t : 0;
  const t0 = rows.length ? rows[0].t : 0;
  const nBuckets = Math.max(1, Math.ceil(duration / bucketSec));
  const timeline = [];
  for (let b = 0; b < nBuckets; b++) {
    timeline.push({ t0: t0 + b * bucketSec, t1: t0 + (b + 1) * bucketSec, a: 0, b: 0, ratio: 0.5 });
  }
  for (const r of rows) {
    const b = Math.min(nBuckets - 1, Math.floor((r.t - t0) / bucketSec));
    if (b < 0) continue;
    if (r.team === "A") timeline[b].a++;
    else if (r.team === "B") timeline[b].b++;
  }
  for (const b of timeline) {
    const total = b.a + b.b;
    b.ratio = total ? b.a / total : 0.5;
  }
  return { rows, frames, aggs, duration, timeline, bucketSec };
}
function meanAgg(list) {
  if (!list.length) return null;
  const keys = ["n", "width", "depth", "cx", "cy", "compact", "lineGap", "blockX", "blockLow", "blockHigh"];
  const out = {};
  for (const k of keys) out[k] = list.reduce((s, a) => s + a[k], 0) / list.length;
  return out;
}
function windowMetrics(index, t0, t1) {
  const A = [];
  const B = [];
  let a = 0;
  let b = 0;
  for (const agg of index.aggs) {
    if (agg.t < t0 || agg.t > t1) continue;
    if (agg.A) A.push(agg.A);
    if (agg.B) B.push(agg.B);
  }
  for (const p of index.rows) {
    if (p.t < t0 || p.t > t1) continue;
    if (p.team === "A") a++;
    else if (p.team === "B") b++;
  }
  const total = a + b;
  return {
    t0,
    t1,
    samples: A.length + B.length,
    A: meanAgg(A),
    B: meanAgg(B),
    possA: total ? a / total : 0,
    possB: total ? b / total : 0
  };
}
function heatGrid(points, team, cols = 12, gridRows = 8, t0 = -Infinity, t1 = Infinity) {
  const counts = new Array(cols * gridRows).fill(0);
  let total = 0;
  for (const p of points) {
    if (team !== "U" && p.team !== team) continue;
    if (p.t < t0 || p.t > t1) continue;
    const c = Math.min(cols - 1, Math.max(0, Math.floor(p.x * cols)));
    const r = Math.min(gridRows - 1, Math.max(0, Math.floor(p.y * gridRows)));
    counts[r * cols + c]++;
    total++;
  }
  const max = Math.max(1, ...counts);
  const values = counts.map((c) => total ? c / total : 0);
  return { cols, rows: gridRows, values, counts, max };
}
function playerStats(rows) {
  const map = /* @__PURE__ */ new Map();
  for (const r of rows) {
    let s = map.get(r.id);
    if (!s) {
      s = {
        id: r.id,
        team: r.team,
        count: 0,
        start: r.t,
        end: r.t,
        meanConf: 0,
        meanX: 0,
        meanY: 0,
        distance: 0,
        topSpeed: 0,
        lastT: r.t,
        lastX: r.x,
        lastY: r.y,
        speeds: []
      };
      map.set(r.id, s);
    }
    s.count++;
    s.meanConf += r.conf;
    s.meanX += r.x;
    s.meanY += r.y;
    s.end = Math.max(s.end, r.t);
    const dt = r.t - s.lastT;
    if (dt > 0 && dt < 1) {
      const d = Math.hypot((r.x - s.lastX) * PITCH_L, (r.y - s.lastY) * PITCH_W);
      s.distance += d;
      s.speeds.push(d / dt);
    }
    s.lastT = r.t;
    s.lastX = r.x;
    s.lastY = r.y;
  }
  const out = [];
  for (const s of map.values()) {
    s.speeds.sort((a, b) => a - b);
    const p95 = s.speeds.length ? s.speeds[Math.min(s.speeds.length - 1, Math.floor(s.speeds.length * 0.95))] : 0;
    out.push({
      id: s.id,
      team: s.team,
      count: s.count,
      start: s.start,
      end: s.end,
      meanConf: s.count ? s.meanConf / s.count : 0,
      meanX: s.count ? s.meanX / s.count : 0,
      meanY: s.count ? s.meanY / s.count : 0,
      distance: s.distance,
      topSpeed: p95
    });
  }
  return out.sort((a, b) => b.count - a.count);
}
var f1 = (n) => Math.round(n * 10) / 10;
function metricsFor(index, t, windowSec = 30, qualityOk = true) {
  const t0 = Math.max(index.frames[0]?.t ?? 0, t - windowSec);
  const t1 = Math.min(index.frames[index.frames.length - 1]?.t ?? 0, t);
  const w = windowMetrics(index, t0, t1);
  const badge = (n) => !qualityOk ? "low" : n === null ? "low" : "approx";
  const cards = [
    {
      key: "team_width",
      label: "\uD300 \uAC00\uB85C \uD3ED (\uC218\uBE44\uD300)",
      value: w.B ? f1(w.B.width) : null,
      unit: "m",
      badge: badge(w.B ? w.B.width : null),
      hint: `\uD654\uBA74 x \uBC94\uC704 \xD7 105m \xB7 ${t0.toFixed(0)}\u2013${t1.toFixed(0)}\uCD08 \uD3C9\uADE0`
    },
    {
      key: "team_depth",
      label: "\uD300 \uC138\uB85C \uAE4A\uC774 (\uC218\uBE44\uD300)",
      value: w.B ? f1(w.B.depth) : null,
      unit: "m",
      badge: badge(w.B ? w.B.depth : null),
      hint: "\uD654\uBA74 y \uBC94\uC704 \xD7 68m (\uADFC\uC0AC)"
    },
    {
      key: "compactness",
      label: "Compactness (\uC218\uBE44\uD300)",
      value: w.B ? f1(w.B.compact) : null,
      unit: "m",
      badge: badge(w.B ? w.B.compact : null),
      hint: "\uC120\uC218 \uAC04 \uD3C9\uADE0 \uAC70\uB9AC \xB7 \uB0AE\uC744\uC218\uB85D \uC751\uC9D1"
    },
    {
      key: "line_gap",
      label: "\uB77C\uC778 \uB2E8\uC808 \uC9C0\uC218 (\uC218\uBE44\uD300)",
      value: w.B ? f1(w.B.lineGap) : null,
      unit: "m",
      badge: badge(w.B ? w.B.lineGap : null),
      hint: "\uAC00\uB85C \uC815\uB82C\uC5D0\uC11C \uAC00\uC7A5 \uD070 \uB77C\uC778 \uAC04 \uAC04\uACA9"
    },
    {
      key: "block_height",
      label: "\uC218\uBE44 \uBE14\uB85D \uB192\uC774 (\uC218\uBE44\uD300)",
      value: w.B ? f1(w.B.blockX) : null,
      unit: "m",
      badge: badge(w.B ? w.B.blockX : null),
      hint: "\uAC00\uC7A5 \uAE4A\uC740 5\uBA85\uC758 \uD3C9\uADE0 x \xB7 \uB0AE\uC744\uC218\uB85D \uB0B4\uB824\uC549\uC74C"
    },
    {
      key: "our_block_height",
      label: "\uC218\uBE44 \uBE14\uB85D \uB192\uC774 (\uC6B0\uB9AC\uD300)",
      value: w.A ? f1(w.A.blockX) : null,
      unit: "m",
      badge: badge(w.A ? w.A.blockX : null),
      hint: "A\uD300 \uAE30\uC900 \xB7 \uAC19\uC740 \uBC29\uC2DD"
    }
  ];
  return { cards, window: w };
}

// src/lib/rules.ts
var r1 = (n) => Math.round(n * 10) / 10;
var clock = (t) => `${Math.floor(t / 60)}:${Math.floor(t % 60).toString().padStart(2, "0")}`;
function windows(index) {
  const start = index.frames[0]?.t ?? 0;
  const end = index.frames[index.frames.length - 1]?.t ?? 0;
  const out = [];
  const step = 15;
  const span = 30;
  for (let t = start; t + 5 <= end; t += step) {
    out.push({ t0: t, t1: Math.min(end, t + span), m: windowMetrics(index, t, Math.min(end, t + span)) });
  }
  return out;
}
function longestRun(ws, pred) {
  let best = [];
  let cur = [];
  for (const w of ws) {
    if (pred(w)) {
      cur.push(w);
      if (cur.length > best.length) best = [...cur];
    } else cur = [];
  }
  return best;
}
function analyze(index, quality, identity) {
  const insights = [];
  const scenes = [];
  const ws = windows(index);
  const our = "A";
  const opp = "B";
  const dataOk = quality.slotCoverage >= 0.6 && quality.frameCoverage >= 0.6;
  const approx = "approx";
  const addScene = (t, label, kind = "problem") => {
    const scene = { id: `scene_${scenes.length + 1}`, t, label, kind };
    scenes.push(scene);
    return scene;
  };
  if (!dataOk) {
    const s = addScene(index.frames[Math.floor(index.frames.length / 2)]?.t ?? 0, "\uB370\uC774\uD130 \uBCF4\uAC15 \uD544\uC694 \uC9C0\uC810", "note");
    insights.push({
      id: "ins_quality",
      layer: "observation",
      text: `\uD504\uB808\uC784\uB2F9 \uD3C9\uADE0 ${quality.meanPerFrame.toFixed(1)}\uBA85(22\uBA85 \uB300\uBE44 ${Math.round(quality.slotCoverage * 100)}%)\uB9CC \uAC80\uCD9C\uB418\uC5B4 \uAC1C\uC778 \uC804\uC220 \uD310\uB2E8\uC740 \uBCF4\uB958\uD569\uB2C8\uB2E4. \uD300 \uB2E8\uC704 \uC9C0\uD45C\uB9CC \uADFC\uC0AC\uAC12\uC73C\uB85C \uC77D\uC5B4 \uC8FC\uC138\uC694.`,
      metricRefs: ["slot_coverage", "frame_coverage"],
      sceneRefs: [s.id],
      confidence: "low"
    });
  }
  const narrowRun = longestRun(ws, (w) => !!w.m.A && w.m.A.cx < 45 && w.m.A.width < 25 && w.m.A.n >= 4);
  if (narrowRun.length >= 2) {
    const w = narrowRun.reduce((a, b) => (b.m.A?.width ?? 99) < (a.m.A?.width ?? 99) ? b : a);
    const width = w.m.A?.width ?? 0;
    const midT = Math.round((w.t0 + w.t1) / 2);
    const s = addScene(midT, `\uBE4C\uB4DC\uC5C5 \uD3ED ${r1(width)}m \uAD6C\uAC04`);
    insights.push({
      id: "ins_width",
      layer: "observation",
      text: `${clock(narrowRun[0].t0)}\u2013${clock(narrowRun[narrowRun.length - 1].t1)} \uAD6C\uAC04 \uC6B0\uB9AC \uD300 \uD3C9\uADE0 \uAC00\uB85C \uD3ED\uC774 ${r1(width)}m\uB85C, \uD6C4\uBC29(\uD3C9\uADE0 x ${r1(w.m.A?.cx ?? 0)}m)\uC5D0\uC11C \uC881\uAC8C \uC11C \uC788\uC5C8\uC2B5\uB2C8\uB2E4(\uAD00\uCE21 ${w.m.A?.n.toFixed(1)}\uBA85/\uD504\uB808\uC784).`,
      metricRefs: ["team_width"],
      sceneRefs: [s.id],
      confidence: approx
    });
    insights.push({
      id: "ins_width_h",
      layer: "hypothesis",
      text: `\uD3ED\uC774 \uC881\uC558\uB358 \uC6D0\uC778 \uD6C4\uBCF4: \uD480\uBC31\uC758 \uC804\uC9C4 \uD3ED \uC81C\uD55C \uB610\uB294 \uC911\uC559 \uBBF8\uB4DC\uD544\uB354\uC758 \uBCFC \uCABD \uC3E0\uB9BC. \uD655\uC778 \uBC29\uBC95 \u2014 \uD574\uB2F9 \uAD6C\uAC04 \uC67C\uCABD\xB7\uC624\uB978\uCABD \uD130\uCE58\uB77C\uC778 10m \uC774\uB0B4 \uAD00\uCE21 \uBE44\uC728\uC744 \uB530\uB85C \uBCF4\uC138\uC694.`,
      metricRefs: ["team_width"],
      sceneRefs: [s.id],
      confidence: "low"
    });
    insights.push({
      id: "ins_width_i",
      layer: "interpretation",
      text: `\uD6C4\uBC29\uC5D0\uC11C \uD3ED\uC744 \uBABB \uBC8C\uB9AC\uBA74 \uC804\uC9C4 \uD328\uC2A4 \uACBD\uB85C\uAC00 \uC911\uC559\uC5D0 \uAC07\uD799\uB2C8\uB2E4. \uD6C8\uB828 \uC81C\uC548: 3\uB3002 \uD3ED \uC720\uC9C0 \uBE4C\uB4DC\uC5C5(\uD130\uCE58\uB77C\uC778 \uC874 \uD45C\uC2DC, 15m \uC774\uC0C1 \uAC04\uACA9 \uC720\uC9C0 \uC2DC \uB4DD\uC810 \uC778\uC815).`,
      metricRefs: ["team_width"],
      sceneRefs: [s.id],
      confidence: approx
    });
  }
  const widthSeries = ws.map((w) => ({ t: (w.t0 + w.t1) / 2, v: w.m.A?.width ?? null })).filter((x) => x.v !== null);
  if (widthSeries.length >= 4) {
    const widest = widthSeries.reduce((a, b) => b.v > a.v ? b : a);
    const tightest = widthSeries.reduce((a, b) => b.v < a.v ? b : a);
    const swing = r1(widest.v - tightest.v);
    if (swing >= 18) {
      const s = addScene(Math.round(tightest.t), `\uD3ED\uC774 \uC881\uC544\uC9C4 ${r1(tightest.v)}m \uAD6C\uAC04`);
      insights.push({
        id: "ins_width_swing",
        layer: "observation",
        text: `\uC6B0\uB9AC \uD300 \uAC00\uB85C \uD3ED\uC774 \uAC00\uC7A5 \uB113\uC744 \uB54C ${r1(widest.v)}m(${clock(widest.t)})\uC5D0\uC11C \uAC00\uC7A5 \uC881\uC744 \uB54C ${r1(tightest.v)}m(${clock(tightest.t)})\uAE4C\uC9C0 ${swing}m \uBCC0\uB3D9\uD588\uC2B5\uB2C8\uB2E4. \uD504\uB808\uC784\uB2F9 \uAD00\uCE21\uC774 ${(ws.find((w) => Math.abs((w.t0 + w.t1) / 2 - tightest.t) < 1)?.m.A?.n ?? 0).toFixed(1)}\uBA85\uC774\uB77C \uD3ED \uAC12\uC740 \uAC80\uCD9C \uB204\uB77D\uC5D0 \uD754\uB4E4\uB9B4 \uC218 \uC788\uC2B5\uB2C8\uB2E4.`,
        metricRefs: ["team_width"],
        sceneRefs: [s.id],
        confidence: approx
      });
      insights.push({
        id: "ins_width_swing_i",
        layer: "interpretation",
        text: `\uD3ED\uC774 \uC881\uC544\uC9C4 \uAD6C\uAC04\uC740 \uC804\uC9C4 \uACBD\uB85C\uAC00 \uC911\uC559\uC5D0 \uBAB0\uB838\uC744 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uD6C8\uB828 \uC81C\uC548: \uD130\uCE58\uB77C\uC778 5m \uC874\uC744 \uD45C\uC2DC\uD558\uACE0 \uD55C \uBC88\uC758 \uC804\uD658\uB9C8\uB2E4 \uBC18\uB300\uD3B8 \uC719\uC5B4\uC5D0\uAC8C 15m \uC774\uC0C1 \uD328\uC2A4\uB97C \uC694\uAD6C\uD558\uB294 \uD3ED \uC720\uC9C0 \uAC8C\uC784.`,
        metricRefs: ["team_width"],
        sceneRefs: [s.id],
        confidence: approx
      });
    }
  }
  const gapRun = longestRun(ws, (w) => (w.m.A?.lineGap ?? 0) > 12);
  if (gapRun.length >= 2) {
    const w = gapRun.reduce((a, b) => (b.m.A?.lineGap ?? 0) > (a.m.A?.lineGap ?? 0) ? b : a);
    const gap = w.m.A?.lineGap ?? 0;
    const s = addScene(Math.round((w.t0 + w.t1) / 2), `\uB77C\uC778 \uB2E8\uC808 ${r1(gap)}m`);
    insights.push({
      id: "ins_linegap",
      layer: "observation",
      text: `${clock(gapRun[0].t0)}\u2013${clock(gapRun[gapRun.length - 1].t1)}\uC5D0 \uC6B0\uB9AC \uD300 \uB77C\uC778 \uC0AC\uC774 \uCD5C\uB300 \uAC04\uACA9\uC774 ${r1(gap)}m\uAE4C\uC9C0 \uBC8C\uC5B4\uC84C\uC2B5\uB2C8\uB2E4(\uAD8C\uC7A5 12m \uC774\uD558).`,
      metricRefs: ["line_gap"],
      sceneRefs: [s.id],
      confidence: approx
    });
    insights.push({
      id: "ins_linegap_h",
      layer: "hypothesis",
      text: `\uAC04\uACA9\uC774 \uBC8C\uC5B4\uC9C4 \uB450 \uB77C\uC778 \uC0AC\uC774 \uACF5\uAC04\uC774 \uC0C1\uB300 \uBCFC \uC6B4\uBC18\uC790\uC758 \uC9C4\uC785\uB85C\uB85C \uC4F0\uC600\uC744 \uAC00\uB2A5\uC131\uC774 \uC788\uC2B5\uB2C8\uB2E4(\uBCFC \uC18C\uC720 \uB370\uC774\uD130 \uC5C6\uC74C \u2192 \uCD94\uC815).`,
      metricRefs: ["line_gap"],
      sceneRefs: [s.id],
      confidence: "low"
    });
    insights.push({
      id: "ins_linegap_i",
      layer: "interpretation",
      text: `\uC218\uBE44 \uB77C\uC778\uACFC \uBBF8\uB4DC\uD544\uB4DC \uB77C\uC778\uC758 \uAC70\uB9AC \uC720\uC9C0\uAC00 \uBA3C\uC800\uC785\uB2C8\uB2E4. \uD6C8\uB828 \uC81C\uC548: \uB450 \uC904 \uAC04\uACA9 10m \uC720\uC9C0\uD558\uBA70 \uD6A1\uC774\uB3D9\uD558\uB294 4-4-2 \uBE14\uB85D \uB4DC\uB9B4(\uCF54\uCE58 \uC2E0\uD638\uC5D0 \uB530\uB77C \uC804 \uB77C\uC778 \uB3D9\uC2DC \uC774\uB3D9).`,
      metricRefs: ["line_gap"],
      sceneRefs: [s.id],
      confidence: approx
    });
  }
  const blockSeries = ws.map((w) => ({ t: (w.t0 + w.t1) / 2, v: w.m.A?.blockX ?? null })).filter((x) => x.v !== null);
  if (blockSeries.length >= 4) {
    const avgBlock = blockSeries.reduce((a, b) => a + b.v, 0) / blockSeries.length;
    const lowest = blockSeries.reduce((a, b) => b.v < a.v ? b : a);
    const highest = blockSeries.reduce((a, b) => b.v > a.v ? b : a);
    if (lowest.v < avgBlock - 8 && lowest.v < 45) {
      const s = addScene(Math.round(lowest.t), `\uBE14\uB85D \uD558\uAC15 ${r1(lowest.v)}m`);
      const drop = r1(avgBlock - lowest.v);
      insights.push({
        id: "ins_block",
        layer: "observation",
        text: `${clock(lowest.t - 15)}\u2013${clock(lowest.t + 15)} \uC6B0\uB9AC \uC218\uBE44 \uBE14\uB85D\uC774 \uC774 \uACBD\uAE30 \uD3C9\uADE0(${r1(avgBlock)}m)\uBCF4\uB2E4 ${drop}m \uB0B4\uB824\uAC04 ${r1(lowest.v)}m\uC600\uC2B5\uB2C8\uB2E4. \uAC00\uC7A5 \uB192\uC558\uB358 \uAD6C\uAC04\uC740 ${clock(highest.t)}\uC758 ${r1(highest.v)}m\uC785\uB2C8\uB2E4.`,
        metricRefs: ["block_height"],
        sceneRefs: [s.id],
        confidence: approx
      });
      insights.push({
        id: "ins_block_h",
        layer: "hypothesis",
        text: `\uBE14\uB85D\uC774 \uB0B4\uB824\uAC04 \uAD6C\uAC04\uC740 \uC0C1\uB300\uC5D0\uAC8C \uACF5\uC744 \uB0B4\uC900 \uC2DC\uAC04\uB300\uC77C \uAC00\uB2A5\uC131\uC774 \uC788\uC2B5\uB2C8\uB2E4(\uBCFC \uC18C\uC720 \uB370\uC774\uD130 \uC5C6\uC74C \u2192 \uCD94\uC815). \uAC19\uC740 \uC2DC\uAC04\uB300 \uC0C1\uB300 \uAC80\uCD9C \uBE44\uC911\uC740 ${Math.round((ws.find((w) => Math.abs((w.t0 + w.t1) / 2 - lowest.t) < 1)?.m.possB ?? 0.5) * 100)}%\uC600\uC2B5\uB2C8\uB2E4.`,
        metricRefs: ["block_height"],
        sceneRefs: [s.id],
        confidence: "low"
      });
      insights.push({
        id: "ins_block_i",
        layer: "interpretation",
        text: `\uBE14\uB85D\uC774 \uB0AE\uC544\uC9C0\uBA74 \uD68C\uBCF5 \uD6C4 \uC5ED\uC2B5 \uAC70\uB9AC\uAC00 \uAE38\uC5B4\uC9D1\uB2C8\uB2E4. \uD6C8\uB828 \uC81C\uC548: \uC6B0\uB9AC \uC9C4\uC601 30m \uC874\uC5D0\uC11C \uBCFC \uD68C\uC218 \uD6C4 8\uCD08 \uC548\uC5D0 \uC288\uD305\uAE4C\uC9C0 \uAC00\uB294 \uC804\uD658 \uB4DC\uB9B4(\uC218\uBE44 \uB77C\uC778\uC740 30m \uC774\uC0C1 \uC720\uC9C0 \uADDC\uCE59).`,
        metricRefs: ["block_height"],
        sceneRefs: [s.id],
        confidence: approx
      });
    }
  }
  const grid = heatGrid(index.rows, our, 12, 8);
  const ranked = grid.values.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v).slice(0, 3);
  const lanes = ranked.map((c) => Math.floor(c.i / 12));
  const sameLane = lanes.every((l) => l === lanes[0]);
  if (sameLane && ranked[0].v > 0.06) {
    const laneName = lanes[0] === 0 ? "\uC624\uB978\uCABD \uCE21\uBA74" : lanes[0] === 1 ? "\uC911\uC559" : "\uC67C\uCABD \uCE21\uBA74";
    const share = ranked.reduce((a, c) => a + c.v, 0) * 100;
    const peak = index.frames[Math.floor(index.frames.length * 0.6)]?.t ?? 0;
    const s = addScene(peak, `\uC810\uC720 \uD3B8\uC911 \xB7 ${laneName}`);
    insights.push({
      id: "ins_space",
      layer: "observation",
      text: `\uC6B0\uB9AC \uD300 \uC704\uCE58 \uC810\uC720 \uC0C1\uC704 3\uCE78\uC774 \uBAA8\uB450 ${laneName}\uC5D0 \uBAB0\uB824 \uC788\uACE0, \uC138 \uCE78 \uD569\uACC4\uAC00 \uC804\uCCB4 \uAD00\uCE21\uC758 ${share.toFixed(1)}%\uC785\uB2C8\uB2E4.`,
      metricRefs: ["space_occupancy"],
      sceneRefs: [s.id],
      confidence: approx
    });
    insights.push({
      id: "ins_space_i",
      layer: "interpretation",
      text: `\uD55C\uCABD\uC5D0 \uBAB0\uB9AC\uBA74 \uBC18\uB300\uD3B8 \uC804\uD658\uC774 \uB2A6\uC5B4\uC9D1\uB2C8\uB2E4. \uD6C8\uB828 \uC81C\uC548: \uD55C\uCABD \uCE21\uBA74 3\uB3002 \uC774\uD6C4 \uBC18\uB300\uD3B8 40m \uC804\uD658 \uD328\uC2A4 2\uD68C\uB97C \uAC15\uC81C\uD558\uB294 \uD3EC\uC9C0\uC158 \uAC8C\uC784.`,
      metricRefs: ["space_occupancy"],
      sceneRefs: [s.id],
      confidence: approx
    });
  }
  const firstWin = ws[0];
  if (firstWin?.m.A) {
    const s = addScene(Math.round((firstWin.t0 + firstWin.t1) / 2), "\uD300 \uB300\uD615 \uAE30\uC900\uC120", "note");
    insights.push({
      id: "ins_shape",
      layer: "observation",
      text: `\uACBD\uAE30 \uCD08\uBC18(${clock(firstWin.t0)}\u2013${clock(firstWin.t1)}) \uC6B0\uB9AC \uD300 \uAC00\uB85C \uD3ED ${r1(firstWin.m.A.width)}m \xB7 \uC138\uB85C \uAE4A\uC774 ${r1(firstWin.m.A.depth)}m \xB7 Compactness ${r1(firstWin.m.A.compact)}m\uB85C \uC2DC\uC791\uD588\uC2B5\uB2C8\uB2E4.`,
      metricRefs: ["team_width", "team_depth", "compactness"],
      sceneRefs: [s.id],
      confidence: approx
    });
  }
  const metricsSample = metricsFor(index, (index.frames[0]?.t ?? 0) + Math.min(60, index.duration), 30, dataOk);
  const summary = [];
  const pick = (id) => insights.find((i) => i.id === id && i.layer === "observation");
  const shape = pick("ins_shape");
  if (shape) summary.push(shape.text);
  const problem = pick("ins_linegap") ?? pick("ins_width") ?? pick("ins_block") ?? pick("ins_space");
  if (problem && !summary.includes(problem.text)) summary.push(problem.text);
  summary.push(
    `\uC774 \uB370\uC774\uD130\uB294 ${quality.rows.toLocaleString()}\uD589 \xB7 ${quality.frames.toLocaleString()}\uD504\uB808\uC784 \xB7 Track ID ${quality.trackIds.toLocaleString()}\uAC1C\uC774\uACE0 \uD300 \uAC80\uCD9C \uBE44\uC911\uC740 A ${Math.round(quality.teamCounts.A / quality.rows * 100)}% : B ${Math.round(quality.teamCounts.B / quality.rows * 100)}%\uC785\uB2C8\uB2E4. \uD788\uD2B8\uB9F5\uC740 \uD300\uBCC4 \uC815\uADDC\uD654\uB85C \uC77D\uACE0, \uAC1C\uC778 \uD310\uB2E8\uC740 \uC218\uB3D9 \uC2DD\uBCC4\uD45C\uAC00 \uD544\uC694\uD569\uB2C8\uB2E4.`
  );
  const cards = playerCardsFrom(index, identity, scenes);
  return { insights, scenes, summary: summary.slice(0, 3), playerCards: cards };
}
function playerCardsFrom(index, identity, scenes) {
  const byId = /* @__PURE__ */ new Map();
  for (const r of index.rows) {
    let s = byId.get(r.id);
    if (!s) {
      s = { id: r.id, n: 0, sx: 0, sy: 0, dist: 0, lastX: r.x, lastY: r.y, lastT: r.t };
      byId.set(r.id, s);
    }
    s.n++;
    s.sx += r.x;
    s.sy += r.y;
    const dt = r.t - s.lastT;
    if (dt > 0 && dt < 1) {
      const step = Math.hypot((r.x - s.lastX) * 105, (r.y - s.lastY) * 68);
      if (step < 4) s.dist += step;
    }
    s.lastX = r.x;
    s.lastY = r.y;
    s.lastT = r.t;
  }
  const list = [...byId.values()].sort((a, b) => b.n - a.n).slice(0, 6);
  const sceneRef = scenes[0]?.id ? [scenes[0].id] : [];
  return list.map((s, rank) => {
    const ident = identity[String(s.id)];
    const label = ident?.jersey ? `#${ident.jersey}${ident.name ? ` ${ident.name}` : ""}` : `Track ${s.id}`;
    const meanX = s.sx / s.n;
    const meanY = s.sy / s.n;
    const zone = meanX < 1 / 3 ? "\uC218\uBE44 1/3" : meanX < 2 / 3 ? "\uC911\uC6D0" : "\uACF5\uACA9 1/3";
    const lane = meanY < 1 / 3 ? "\uC624\uB978\uCABD" : meanY < 2 / 3 ? "\uC911\uC559" : "\uC67C\uCABD";
    return {
      player: label,
      jersey: ident?.jersey ?? "",
      praise: `\uAD00\uCE21 ${s.n}\uD68C(\uC774 \uACBD\uAE30 ${rank + 1}\uC704)\uB85C \uAFB8\uC900\uD788 \uC7A1\uD78C \uC120\uC218\uC785\uB2C8\uB2E4. \uD654\uBA74 \uD658\uC0B0 \uC774\uB3D9 \uAC70\uB9AC ${Math.round(s.dist)}m \xB7 \uD3C9\uADE0 \uC704\uCE58 ${zone} ${lane}.`,
      improve: `\uD3C9\uADE0 \uC704\uCE58(${zone})\uC5D0\uC11C ${zone === "\uACF5\uACA9 1/3" ? "\uC218\uBE44 \uC804\uD658 \uC2DC \uBCF5\uADC0 \uAC70\uB9AC\uAC00 \uAE38\uC5B4\uC9C8 \uC218 \uC788\uC2B5\uB2C8\uB2E4" : "\uC804\uC9C4 \uAD00\uC5EC\uB97C \uB298\uB9B4 \uC5EC\uC9C0\uAC00 \uC788\uC2B5\uB2C8\uB2E4"}. Track ID \uB2E8\uD3B8\uD654\uB85C \uC77C\uBD80 \uAD6C\uAC04\uC774 \uB204\uB77D\uB410\uC744 \uC218 \uC788\uC73C\uB2C8 \uC601\uC0C1\uC73C\uB85C \uD655\uC778\uD558\uC138\uC694.`,
      sceneRefs: sceneRef
    };
  });
}

// test/core.test.ts
function loadCsv(file) {
  const csv = fs.readFileSync(file, "utf8");
  const lines = csv.split(/\r?\n/).filter(Boolean);
  const header = lines[0].replace(/^\uFEFF/, "").split(",");
  const idx = (name) => header.indexOf(name);
  const rows = [];
  const labelCount = /* @__PURE__ */ new Map();
  for (const line of lines.slice(1)) {
    const c = line.split(",");
    const x = Number(c[idx("x_norm")]);
    const y = Number(c[idx("y_norm")]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const label = c[idx("team")] ?? "";
    labelCount.set(label, (labelCount.get(label) ?? 0) + 1);
    rows.push({
      frame: Number(c[idx("frame")]),
      t: Number(c[idx("time_sec")]),
      id: Math.round(Number(c[idx("track_id")])),
      x,
      y,
      conf: Number(c[idx("confidence")]),
      team: normalizeTeamLabel(label),
      raw: label
    });
  }
  rows.sort((a, b) => a.t - b.t || a.frame - b.frame);
  return { rows, labelCount };
}
function report(checks, title) {
  let bad = 0;
  console.log(`
=== ${title} ===`);
  for (const [name, ok, detail] of checks) {
    if (!ok) bad++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}  (${detail})`);
  }
  return bad;
}
var failures = 0;
var samplePath = path.resolve("public/sample-detections.csv");
if (fs.existsSync(samplePath)) {
  const { rows, labelCount } = loadCsv(samplePath);
  const q = buildQuality(rows, labelCount);
  const index = buildIndex(rows);
  const m = metricsFor(index, 60, 30);
  const grid = heatGrid(rows, "A", 12, 8, 0, 95);
  const stats = playerStats(rows);
  const a = analyze(index, q, {});
  failures += report(
    [
      ["sample rows > 0", q.rows > 0, String(q.rows)],
      ["sample frames > 0", q.frames > 0, String(q.frames)],
      ["sample conf in 0..1", q.meanConf > 0 && q.meanConf <= 1, q.meanConf.toFixed(3)],
      ["sample index frames", index.frames.length === q.frames, String(index.frames.length)],
      ["sample metric cards 6", m.cards.length === 6, String(m.cards.length)],
      ["sample grid 96 cells", grid.values.length === 96, String(grid.values.length)],
      [
        "sample grid normalized ~1",
        Math.abs(grid.values.reduce((x, y) => x + y, 0) - 1) < 1e-9,
        grid.values.reduce((x, y) => x + y, 0).toFixed(4)
      ],
      ["sample player stats > 0", stats.length > 0, String(stats.length)],
      ["sample insights have evidence", a.insights.every((i) => i.metricRefs.length + i.sceneRefs.length > 0), String(a.insights.length)],
      ["sample summary 3 lines", a.summary.length === 3, String(a.summary.length)]
    ],
    "demo match (public/sample-detections.csv)"
  );
} else {
  console.log(`
=== demo match ===
SKIP  ${samplePath} not found`);
}
var realCandidates = [
  process.env.TACTIQ_CSV,
  path.resolve("../downloads/tactiq_0_5_filtered_detections.csv"),
  path.resolve("test/full.csv")
  // local-only convenience; ignored by git
].filter((p) => Boolean(p));
var realPath = realCandidates.find((p) => fs.existsSync(p));
if (!realPath) {
  console.log(
    `
=== real match ===
SKIP  real 20-column CSV not found. Looked for:
` + realCandidates.map((p) => `  - ${p}`).join("\n") + `
      Set TACTIQ_CSV=/path/to/detections.csv to run the exact-number checks.`
  );
} else {
  console.log(`
real match CSV: ${realPath}`);
  const { rows, labelCount } = loadCsv(realPath);
  const q = buildQuality(rows, labelCount);
  const checks = [
    ["rows 59,758", q.rows === 59758, String(q.rows)],
    ["frames 6,125", q.frames === 6125, String(q.frames)],
    ["ids 1,565", q.trackIds === 1565, String(q.trackIds)],
    ["bias 67", q.teamBias === 67, String(q.teamBias)],
    ["mean conf 0.59", Math.abs(q.meanConf - 0.594) < 0.01, q.meanConf.toFixed(3)],
    ["mean per frame 9.8", Math.abs(q.meanPerFrame - 9.8) < 0.1, q.meanPerFrame.toFixed(2)],
    ["median per id 23", q.medianPerId === 23, String(q.medianPerId)],
    ["duration 536.7", Math.abs(q.duration - 536.67) < 0.1, q.duration.toFixed(2)],
    ["team counts", q.teamCounts.A === 40211 && q.teamCounts.B === 19547, JSON.stringify(q.teamCounts)],
    ["warnings exist", q.warnings.length >= 2, String(q.warnings.length)]
  ];
  const t0 = Date.now();
  const index = buildIndex(rows);
  const buildMs = Date.now() - t0;
  const m = metricsFor(index, 300, 30);
  const w = windowMetrics(index, 240, 300);
  const grid = heatGrid(rows, "B", 12, 8, 0, 536);
  const stats = playerStats(rows);
  const a = analyze(index, q, {});
  checks.push(
    ["index frames", index.frames.length === 6125, String(index.frames.length)],
    ["timeline buckets", index.timeline.length === 18, String(index.timeline.length)],
    ["metric cards 6", m.cards.length === 6, String(m.cards.length)],
    ["cards numeric", m.cards.filter((c) => c.value !== null).length >= 4, m.cards.map((c) => c.value).join(",")],
    ["window metrics samples", w.samples > 0, String(w.samples)],
    ["grid 96 cells", grid.values.length === 96, String(grid.values.length)],
    ["grid normalized ~1", Math.abs(grid.values.reduce((x, y) => x + y, 0) - 1) < 1e-9, grid.values.reduce((x, y) => x + y, 0).toFixed(4)],
    ["player stats sorted", stats.length === 1565 && stats[0].count >= stats[1].count, String(stats.length)],
    ["insights have evidence", a.insights.every((i) => i.metricRefs.length + i.sceneRefs.length > 0), String(a.insights.length)],
    ["scenes exist", a.scenes.length >= 3, String(a.scenes.length)],
    ["summary 3 lines", a.summary.length === 3, String(a.summary.length)],
    ["player cards", a.playerCards.length === 6, String(a.playerCards.length)],
    ["build < 3s", buildMs < 3e3, `${buildMs}ms`]
  );
  failures += report(checks, "real match (exact numbers)");
  console.log("\n--- summary ---");
  a.summary.forEach((s) => console.log("\u2022", s));
  console.log("\n--- insights ---");
  for (const i of a.insights) console.log(`[${i.layer}] ${i.text.slice(0, 120)}\u2026 refs=${i.metricRefs}/${i.sceneRefs}`);
  console.log("\n--- cards ---");
  a.playerCards.slice(0, 3).forEach((c) => console.log(c.player, "|", c.praise.slice(0, 70)));
}
console.log(`
${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}`);
if (failures > 0) process.exit(1);
/*! Bundled license information:

papaparse/papaparse.js:
  (* @license
  Papa Parse
  v5.7.1
  https://github.com/mholt/PapaParse
  License: MIT
  *)
*/
