import createQueryClient from "openapi-react-query";
import { api } from "./client";

/** TanStack Query hooks typed from the spec, e.g. `$api.useQuery("get", "/v1/auth/me")`. */
export const $api = createQueryClient(api);
