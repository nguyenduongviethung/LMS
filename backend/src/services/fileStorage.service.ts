import "dotenv/config";
import {
    CreateBucketCommand,
    DeleteObjectCommand,
    GetObjectCommand,
    HeadBucketCommand,
    PutObjectCommand,
    S3Client,
    S3ServiceException,
} from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";

const requiredEnv = (name: string): string => {
    const value = process.env[name];
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
};

const port = Number(requiredEnv("STORAGE_PORT"));
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("STORAGE_PORT must be a valid TCP port");
}

const bucket = requiredEnv("STORAGE_BUCKET");
const useSSLValue = requiredEnv("STORAGE_USE_SSL");
if (useSSLValue !== "true" && useSSLValue !== "false") {
    throw new Error("STORAGE_USE_SSL must be either true or false");
}

const client = new S3Client({
    endpoint: `${useSSLValue === "true" ? "https" : "http"}://${requiredEnv("STORAGE_ENDPOINT")}:${port}`,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: {
        accessKeyId: requiredEnv("STORAGE_ACCESS_KEY"),
        secretAccessKey: requiredEnv("STORAGE_SECRET_KEY"),
    },
});

let bucketReady: Promise<void> | undefined;

const ensureBucket = async (): Promise<void> => {
    if (!bucketReady) {
        bucketReady = (async () => {
            try {
                await client.send(new HeadBucketCommand({ Bucket: bucket }));
            } catch (error) {
                if (!(error instanceof S3ServiceException) || error.$metadata.httpStatusCode !== 404) {
                    throw error;
                }

                try {
                    await client.send(new CreateBucketCommand({ Bucket: bucket }));
                } catch (createError) {
                    if (
                        !(createError instanceof S3ServiceException) ||
                        !["BucketAlreadyExists", "BucketAlreadyOwnedByYou"].includes(createError.name)
                    ) {
                        throw createError;
                    }
                }
            }
        })().catch((error: unknown) => {
            bucketReady = undefined;
            throw error;
        });
    }
    await bucketReady;
};

export const FileStorageService = {
    async upload(buffer: Buffer, originalName: string, contentType: string): Promise<string> {
        await ensureBucket();
        const objectKey = randomUUID();
        await client.send(new PutObjectCommand({
            Bucket: bucket,
            Key: objectKey,
            Body: buffer,
            ContentType: contentType,
            Metadata: {
                "original-name": encodeURIComponent(originalName),
            },
        }));
        return objectKey;
    },

    async download(objectKey: string): Promise<Readable> {
        await ensureBucket();
        const result = await client.send(new GetObjectCommand({
            Bucket: bucket,
            Key: objectKey,
        }));
        if (!(result.Body instanceof Readable)) {
            throw new Error("Object storage returned a non-readable response body");
        }
        return result.Body;
    },

    async delete(objectKey: string): Promise<void> {
        await client.send(new DeleteObjectCommand({
            Bucket: bucket,
            Key: objectKey,
        }));
    },
};
