using UnityEngine;
public class KaelController:MonoBehaviour{
 public float speed=5.2f,turn=12f; public Animator anim; Vector2 input; bool dash;
 public void SetMove(Vector2 v)=>input=v; public void Dash()=>dash=true;
 void Update(){var cam=Camera.main.transform;var f=Vector3.ProjectOnPlane(cam.forward,Vector3.up).normalized;
 var r=Vector3.ProjectOnPlane(cam.right,Vector3.up).normalized;var move=f*input.y+r*input.x;
 if(move.sqrMagnitude>.01f){transform.rotation=Quaternion.Slerp(transform.rotation,Quaternion.LookRotation(move),turn*Time.deltaTime);
 transform.position+=move.normalized*speed*(dash?2.2f:1f)*Time.deltaTime;}
 if(anim)anim.SetFloat("Speed",move.magnitude); dash=false;}}
