import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC = "evolin:public";

export const Public = () => SetMetadata(IS_PUBLIC, true);
