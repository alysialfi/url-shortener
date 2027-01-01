import { InMemoryLinkStore } from "../inMemoryLinkStore.js";
import { SqliteLinkStore } from "../sqliteLinkStore.js";
import { describeLinkStore } from "./describeLinkStore.js";

describeLinkStore("in memory", () => new InMemoryLinkStore());
describeLinkStore("SQLite", () => new SqliteLinkStore(":memory:"));
