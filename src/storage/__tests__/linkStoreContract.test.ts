import { InMemoryLinkStore } from "../inMemoryLinkStore.js";
import { describeLinkStore } from "./describeLinkStore.js";

describeLinkStore("in memory", () => new InMemoryLinkStore());
