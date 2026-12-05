import { ClassService } from "@/features/class/service/class.service";
import { UserService } from "@/features/user/service/user.service";
import { UserClassService } from "@/features/userClass/service/userClass.service";
import { UserRole } from "@shared/src/enums/user.enum";
import { UserClassRole } from "@shared/src/enums/userClass.enum";
import { UserIdentity } from "@shared/src/types/user.types";

export const ClassPolicy = {
    async get(currentUser: UserIdentity, classId: number): Promise<boolean> {
        const allowedClassIds = await ClassService.getAllowedClassIds(currentUser);
        return allowedClassIds.includes(classId);
    },

    async create(currentUser: UserIdentity): Promise<boolean> {
        return await UserService.getUserRole(currentUser) === UserRole.ADMIN;
    },

    async update(currentUser: UserIdentity, classId: number): Promise<boolean> {
        if (await UserService.getUserRole(currentUser) === UserRole.ADMIN) {
            return true;
        }
        return UserClassService.getUserClassRoles(currentUser.userId, classId).then(userClasses => {
            return userClasses.some(role => role === UserClassRole.TEACHER);
        });
    },

    async delete(currentUser: UserIdentity): Promise<boolean> {
        return await UserService.getUserRole(currentUser) === UserRole.ADMIN;
    },
};